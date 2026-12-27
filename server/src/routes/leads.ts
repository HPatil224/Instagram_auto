import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { Conversation, Lead } from '../models/index.js';

const leadUpdateSchema = z.object({
  name: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  email: z.string().trim().optional(),
  interest: z.string().trim().optional(),
  status: z.enum(['new', 'contacted', 'enrolled']).optional(),
  notes: z.string().trim().optional(),
});

export function createLeadsRouter() {
  const router = Router();

  router.get('/', async (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const filter: Record<string, unknown> = {};
    if (status && ['new', 'contacted', 'enrolled'].includes(status)) {
      filter.status = status;
    }

    const [leads, conversations] = await Promise.all([
      Lead.find(filter).sort({ updatedAt: -1 }).limit(200).lean(),
      Conversation.find().select('_id username igScopedUserId botPaused').lean(),
    ]);

    const convMap = new Map(conversations.map((c) => [String(c._id), c]));
    const items = leads.map((l) => {
      const conv = convMap.get(String(l.conversationId));
      return {
        ...l,
        username: conv?.username ?? null,
        botPaused: conv?.botPaused ?? false,
      };
    });

    res.json({ leads: items });
  });

  router.patch('/:id', async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ error: 'Invalid lead id' });
      return;
    }

    const parsed = leadUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid lead update payload.' });
      return;
    }

    const updated = await Lead.findByIdAndUpdate(
      req.params.id,
      { $set: parsed.data },
      { new: true }
    ).lean();

    if (!updated) {
      res.status(404).json({ error: 'Lead not found' });
      return;
    }

    res.json({ lead: updated });
  });

  return router;
}
