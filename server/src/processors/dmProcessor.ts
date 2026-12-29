import { Conversation, KnowledgeEntry, Lead, Message } from '../models/index.js';
import {
  buildCoachingSystemPrompt,
  createLlmProvider,
  type LlmChatMessage,
  type LlmProvider,
  type LlmStructuredReply,
} from '../services/llm/index.js';
import {
  checkUserFollowsBusiness,
  getFollowGateConfig,
  sendInstagramDm,
} from '../services/meta/messaging.js';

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
  getFollowGate: typeof getFollowGateConfig;
  checkFollowStatus: typeof checkUserFollowsBusiness;
}

const defaultDeps: DmProcessorDeps = {
  getLlmProvider: createLlmProvider,
  sendDm: sendInstagramDm,
  getFollowGate: getFollowGateConfig,
  checkFollowStatus: checkUserFollowsBusiness,
};

const FOLLOWED_QUICK_REPLIES = [{ title: "I've Followed ✓", payload: "I've Followed" }];

export function extractQuickContactDetails(text: string): { phone?: string; email?: string } {
  const result: { phone?: string; email?: string } = {};
  const emailMatch = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  if (emailMatch) {
    result.email = emailMatch[0];
  }
  const phoneMatch = text.match(/(?:\+?\d[\d\s-]{8,14}\d)/);
  if (phoneMatch) {
    const digits = phoneMatch[0].replace(/\D/g, '');
    if (digits.length >= 8 && digits.length <= 15) {
      result.phone = phoneMatch[0].trim();
    }
  }
  return result;
}

const HUMAN_HANDOFF_FALLBACK_REPLY =
  "Thanks for reaching out to Apex JEE Academy! Please wait a moment — I'm passing your message to a real counselor who will reply to you right here shortly. Feel free to drop your phone number while you wait if you'd like a callback.";

export async function processDmJob(
  payload: DmJobPayload,
  deps: Partial<DmProcessorDeps> = {},
  options?: { retriesRemaining?: boolean }
): Promise<{ created: boolean; replied: boolean; pausedReason?: string }> {
  const resolvedDeps: DmProcessorDeps = { ...defaultDeps, ...deps };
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
    if (conversation.pauseReason === 'needs_human') {
      const quickContact = extractQuickContactDetails(payload.text);
      if (quickContact.phone || quickContact.email) {
        await Lead.findOneAndUpdate(
          { conversationId: conversation._id },
          {
            $set: quickContact,
            $setOnInsert: {
              conversationId: conversation._id,
              igScopedUserId: payload.senderId,
              interest: 'Human Follow-up',
              status: 'new',
            },
          },
          { upsert: true, new: true }
        );
      }
    }
    return { created: true, replied: false, pausedReason: conversation.pauseReason ?? 'paused' };
  }

  if (!isWithin24Hours(conversation.lastUserMessageAt)) {
    return { created: true, replied: false, pausedReason: 'outside_24h_window' };
  }

  const [followGate, followStatus] = await Promise.all([
    resolvedDeps.getFollowGate(),
    resolvedDeps.checkFollowStatus(payload.senderId),
  ]);

  if (followGate.enabled && followStatus.known && followStatus.follows === false) {
    const freshBeforeGate = await Conversation.findById(conversation._id).lean();
    if (freshBeforeGate?.botPaused) {
      return {
        created: true,
        replied: false,
        pausedReason: freshBeforeGate.pauseReason ?? 'paused',
      };
    }

    const gateRes = await resolvedDeps.sendDm(
      payload.senderId,
      followGate.message,
      undefined,
      FOLLOWED_QUICK_REPLIES
    );
    await Message.create({
      conversationId: conversation._id,
      ...(gateRes.data?.message_id ? { mid: gateRes.data.message_id } : {}),
      direction: 'outbound',
      senderType: 'bot',
      text: followGate.message,
      status: gateRes.ok ? 'sent' : 'failed',
    });
    await Conversation.updateOne(
      { _id: conversation._id },
      {
        $set: {
          ...(followStatus.username && !conversation.username
            ? { username: followStatus.username }
            : {}),
          lastMessagePreview: followGate.message.slice(0, 120),
        },
      }
    );
    return { created: true, replied: gateRes.ok };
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
  const llm = resolvedDeps.getLlmProvider();
  const isFollowConfirm = /^(?:followed|i'?ve followed|done|yes|ok)\b/i.test(payload.text.trim());
  let promptInput =
    payload.contextType === 'story_reply'
      ? `[Context: User replied to or mentioned @apex_jee_academy in an Instagram Story] ${payload.text}`
      : payload.text;
  if (conversation.pendingUnlockText) {
    promptInput = `[Context: User now follows @apex_jee_academy. Share these unlocked rule details clearly and also respond to their message: ${conversation.pendingUnlockText}] ${promptInput}`;
  } else if (isFollowConfirm && history.length > 0) {
    promptInput = `[Context: User just confirmed following @apex_jee_academy. Answer their earlier question from conversation history helpfuly now!] ${promptInput}`;
  }

  let structured: LlmStructuredReply;
  try {
    structured = await llm.generateStructuredReply({
      systemPrompt,
      history,
      userMessage: promptInput,
    });
  } catch (err: unknown) {
    if (options?.retriesRemaining === true) {
      throw err;
    }
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[DM Handoff Fallback] senderId=${payload.senderId} reason=${msg}`);
    structured = {
      reply: HUMAN_HANDOFF_FALLBACK_REPLY,
      lead: extractQuickContactDetails(payload.text),
      needs_human: true,
    };
  }

  // Upsert Lead if any contact/interest fields were extracted, or log escalation for human follow-up
  const leadUpdate: Record<string, string> = {};
  if (structured.lead.name) leadUpdate.name = structured.lead.name;
  if (structured.lead.phone) leadUpdate.phone = structured.lead.phone;
  if (structured.lead.email) leadUpdate.email = structured.lead.email;
  if (structured.lead.interest) leadUpdate.interest = structured.lead.interest;

  const hasExtractedFields = Object.keys(leadUpdate).length > 0;
  if (hasExtractedFields || structured.needs_human) {
    if (!hasExtractedFields && structured.needs_human) {
      leadUpdate.notes = `Needs human reply: "${payload.text.slice(0, 140)}"`;
    }
    await Lead.findOneAndUpdate(
      { conversationId: conversation._id },
      {
        $set: leadUpdate,
        $setOnInsert: {
          conversationId: conversation._id,
          igScopedUserId: payload.senderId,
          ...(hasExtractedFields ? {} : { interest: 'Human Follow-up' }),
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

  const sendRes = await resolvedDeps.sendDm(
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
    ...(followStatus.username && !conversation.username
      ? { username: followStatus.username }
      : {}),
  };
  if (structured.needs_human) {
    convUpdates.botPaused = true;
    convUpdates.pauseReason = 'needs_human';
  }
  await Conversation.updateOne(
    { _id: conversation._id },
    {
      $set: convUpdates,
      ...(conversation.pendingUnlockText ? { $unset: { pendingUnlockText: '' } } : {}),
    }
  );

  return {
    created: true,
    replied: sendRes.ok,
    ...(structured.needs_human ? { pausedReason: 'needs_human' } : {}),
  };
}
