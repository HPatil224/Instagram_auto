import { Conversation, KnowledgeEntry, Lead, Message } from '../models/index.js';
import {
  buildCoachingSystemPrompt,
  createLlmProvider,
  type LlmChatMessage,
  type LlmProvider,
} from '../services/llm/index.js';
import { sendInstagramDm } from '../services/meta/messaging.js';

export interface DmJobPayload {
  mid: string;
  senderId: string;
  senderUsername?: string;
  text: string;
  contextType?: 'dm' | 'story_reply' | 'postback' | 'quick_reply';
  timestamp?: number;
}

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

const QUICK_REPLY_CHIPS = [
  { title: 'Target Fees', payload: 'What are the Target batch fees?' },
  { title: 'Class Timings', payload: 'What are the class timings?' },
  { title: 'Scholarship Test', payload: 'Tell me about ASAT scholarship' },
  { title: 'Talk to Counselor', payload: 'I want to speak with a human counselor' },
];

export function isWithin24Hours(lastUserMessageAt?: Date | string, now = new Date()): boolean {
  if (!lastUserMessageAt) return false;
  const ts =
    lastUserMessageAt instanceof Date ? lastUserMessageAt.getTime() : Date.parse(lastUserMessageAt);
  if (Number.isNaN(ts)) return false;
  return now.getTime() - ts <= TWENTY_FOUR_HOURS_MS;
}

export interface DmProcessorDeps {
  getLlmProvider: () => LlmProvider;
  sendDm: typeof sendInstagramDm;
}

const defaultDeps: DmProcessorDeps = {
  getLlmProvider: createLlmProvider,
  sendDm: sendInstagramDm,
};

export async function processDmJob(
  payload: DmJobPayload,
  deps: DmProcessorDeps = defaultDeps
): Promise<{ created: boolean; replied: boolean; pausedReason?: string }> {
  const existingMsg = await Message.findOne({ mid: payload.mid }).lean();
  if (existingMsg) {
    const alreadyReplied = await Message.findOne({
      conversationId: existingMsg.conversationId,
      direction: 'outbound',
      createdAt: { $gte: existingMsg.createdAt },
    }).lean();
    if (alreadyReplied) {
      return { created: false, replied: false };
    }
  }

  const now = payload.timestamp ? new Date(payload.timestamp) : new Date();
  const conversation = await Conversation.findOneAndUpdate(
    { igScopedUserId: payload.senderId },
    {
      $set: {
        ...(payload.senderUsername ? { username: payload.senderUsername } : {}),
        lastUserMessageAt: now,
        lastMessagePreview: payload.text.slice(0, 120),
      },
      $setOnInsert: {
        igScopedUserId: payload.senderId,
        botPaused: false,
      },
    },
    { upsert: true, new: true }
  );

  let inboundMsgId = existingMsg?._id;
  if (!inboundMsgId) {
    try {
      const createdDoc = await Message.create({
        conversationId: conversation._id,
        mid: payload.mid,
        direction: 'inbound',
        senderType: 'user',
        text: payload.text,
        contextType: payload.contextType ?? 'dm',
        status: 'sent',
      });
      inboundMsgId = createdDoc._id;
    } catch (err: unknown) {
      const mongoErr = err as { code?: number };
      if (mongoErr?.code === 11000) {
        return { created: false, replied: false };
      }
      throw err;
    }
  }

  console.log(
    `[DM Logged] mid=${payload.mid} senderId=${payload.senderId} text=${JSON.stringify(payload.text)}`
  );

  if (conversation.botPaused) {
    return { created: true, replied: false, pausedReason: conversation.pauseReason ?? 'paused' };
  }

  if (!isWithin24Hours(conversation.lastUserMessageAt)) {
    return { created: true, replied: false, pausedReason: 'outside_24h_window' };
  }

  const [kbEntries, recentMessages] = await Promise.all([
    KnowledgeEntry.find({ isActive: true }).lean(),
    Message.find({
      conversationId: conversation._id,
      _id: { $ne: inboundMsgId },
    })
      .sort({ createdAt: -1 })
      .limit(12)
      .lean(),
  ]);

  const history: LlmChatMessage[] = recentMessages.reverse().map((m) => ({
    role: m.direction === 'inbound' ? 'user' : 'assistant',
    content: m.text,
  }));

  const systemPrompt = buildCoachingSystemPrompt(kbEntries);
  const llm = deps.getLlmProvider();
  const promptInput =
    payload.contextType === 'story_reply'
      ? `[Context: User replied to or mentioned @apex_jee_academy in an Instagram Story] ${payload.text}`
      : payload.text;
  const structured = await llm.generateStructuredReply({
    systemPrompt,
    history,
    userMessage: promptInput,
  });

  // Upsert Lead if any contact/interest fields were extracted
  const leadUpdate: Record<string, string> = {};
  if (structured.lead.name) leadUpdate.name = structured.lead.name;
  if (structured.lead.phone) leadUpdate.phone = structured.lead.phone;
  if (structured.lead.email) leadUpdate.email = structured.lead.email;
  if (structured.lead.interest) leadUpdate.interest = structured.lead.interest;

  if (Object.keys(leadUpdate).length > 0) {
    await Lead.findOneAndUpdate(
      { conversationId: conversation._id },
      {
        $set: leadUpdate,
        $setOnInsert: {
          conversationId: conversation._id,
          igScopedUserId: payload.senderId,
          status: 'new',
        },
      },
      { upsert: true, new: true }
    );
  }

  // Re-check pause flag immediately before every automated send
  const freshConv = await Conversation.findById(conversation._id).lean();
  if (freshConv?.botPaused) {
    return { created: true, replied: false, pausedReason: freshConv.pauseReason ?? 'paused' };
  }

  const sendRes = await deps.sendDm(
    payload.senderId,
    structured.reply,
    undefined,
    structured.needs_human ? undefined : QUICK_REPLY_CHIPS
  );
  await Message.create({
    conversationId: conversation._id,
    ...(sendRes.data?.message_id ? { mid: sendRes.data.message_id } : {}),
    direction: 'outbound',
    senderType: 'bot',
    text: structured.reply,
    status: sendRes.ok ? 'sent' : 'failed',
  });

  const convUpdates: Record<string, unknown> = {
    lastMessagePreview: structured.reply.slice(0, 120),
  };
  if (structured.needs_human) {
    convUpdates.botPaused = true;
    convUpdates.pauseReason = 'needs_human';
  }
  await Conversation.updateOne({ _id: conversation._id }, { $set: convUpdates });

  return {
    created: true,
    replied: sendRes.ok,
    ...(structured.needs_human ? { pausedReason: 'needs_human' } : {}),
  };
}
