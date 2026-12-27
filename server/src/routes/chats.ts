import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { Conversation, Lead, Message } from '../models/index.js';
import { isWithin24Hours } from '../processors/dmProcessor.js';
import { sendInstagramDm } from '../services/meta/messaging.js';

const pauseSchema = z.object({
  paused: z.boolean(),
});

const replySchema = z.object({
  text: z.string().trim().min(1).max(1000),
});

export interface ChatsRouterDeps {
  sendDm: typeof sendInstagramDm;
}

export function createChatsRouter(deps: ChatsRouterDeps = { sendDm: sendInstagramDm }) {
  const router = Router();

  router.get('/', async (_req, res) => {
    const [conversations, leads] = await Promise.all([
      Conversation.find().sort({ updatedAt: -1 }).limit(100).lean(),
      Lead.find().lean(),
    ]);

    const leadByConvId = new Map<string, (typeof leads)[number]>();
    for (const lead of leads) {
      leadByConvId.set(String(lead.conversationId), lead);
    }

    const items = conversations.map((c) => ({
      ...c,
      within24hWindow: isWithin24Hours(c.lastUserMessageAt),
      lead: leadByConvId.get(String(c._id)) ?? null,
    }));

    res.json({ chats: items });
  });

  router.get('/:id', async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ error: 'Invalid conversation id' });
      return;
    }

    const conv = await Conversation.findById(req.params.id).lean();
    if (!conv) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }

    const [messages, lead] = await Promise.all([
      Message.find({ conversationId: conv._id }).sort({ createdAt: 1 }).lean(),
      Lead.findOne({ conversationId: conv._id }).lean(),
    ]);

    res.json({
      chat: {
        ...conv,
        within24hWindow: isWithin24Hours(conv.lastUserMessageAt),
      },
      messages,
      lead: lead ?? null,
    });
  });

  router.patch('/:id/pause', async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ error: 'Invalid conversation id' });
      return;
    }

    const parsed = pauseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Boolean `paused` field is required.' });
      return;
    }

    const update = parsed.data.paused
      ? { $set: { botPaused: true, pauseReason: 'operator' as const } }
      : { $set: { botPaused: false }, $unset: { pauseReason: '' } };

    const updated = await Conversation.findByIdAndUpdate(req.params.id, update, { new: true }).lean();
    if (!updated) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }

    res.json({
      chat: {
        ...updated,
        within24hWindow: isWithin24Hours(updated.lastUserMessageAt),
      },
    });
  });

  router.post('/:id/reply', async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ error: 'Invalid conversation id' });
      return;
    }

    const parsed = replySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Reply text is required (1-1000 chars).' });
      return;
    }

    // Manual reply automatically pauses the bot for this chat immediately
    const conv = await Conversation.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          botPaused: true,
          pauseReason: 'manual_reply',
          lastMessagePreview: parsed.data.text.slice(0, 120),
        },
      },
      { new: true }
    ).lean();

    if (!conv) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }

    const sendRes = await deps.sendDm(conv.igScopedUserId, parsed.data.text);
    const msg = await Message.create({
      conversationId: conv._id,
      ...(sendRes.data?.message_id ? { mid: sendRes.data.message_id } : {}),
      direction: 'outbound',
      senderType: 'human',
      text: parsed.data.text,
      status: sendRes.ok ? 'sent' : 'failed',
    });

    res.json({
      ok: sendRes.ok,
      message: msg,
      chat: {
        ...conv,
        within24hWindow: isWithin24Hours(conv.lastUserMessageAt),
      },
      ...(sendRes.error ? { deliveryError: sendRes.error } : {}),
    });
  });

  return router;
}
