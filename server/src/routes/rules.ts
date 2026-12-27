import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { KeywordRule, KnowledgeEntry } from '../models/index.js';

const toggleSchema = z.object({
  isActive: z.boolean(),
});

const createRuleSchema = z.object({
  name: z.string().trim().min(1),
  keywords: z.array(z.string().trim().min(1)).min(1),
  matchType: z.enum(['exact', 'contains']).default('contains'),
  mediaId: z.string().trim().optional(),
  publicReplyTemplates: z.array(z.string().trim().min(1)).min(1),
  privateReplyText: z.string().trim().min(1),
});

const createKbSchema = z.object({
  category: z.string().trim().min(1),
  title: z.string().trim().min(1),
  content: z.string().trim().min(1),
  keywords: z.array(z.string().trim()).default([]),
});

export function createRulesRouter() {
  const router = Router();

  router.get('/rules', async (_req, res) => {
    const rules = await KeywordRule.find().sort({ createdAt: -1 }).lean();
    res.json({ rules });
  });

  router.post('/rules', async (req, res) => {
    const parsed = createRuleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid keyword rule payload.' });
      return;
    }
    const created = await KeywordRule.create(parsed.data);
    res.status(201).json({ rule: created });
  });

  router.patch('/rules/:id', async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ error: 'Invalid rule id' });
      return;
    }
    const parsed = toggleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Boolean `isActive` required.' });
      return;
    }
    const updated = await KeywordRule.findByIdAndUpdate(
      req.params.id,
      { $set: { isActive: parsed.data.isActive } },
      { new: true }
    ).lean();
    if (!updated) {
      res.status(404).json({ error: 'Rule not found' });
      return;
    }
    res.json({ rule: updated });
  });

  router.get('/knowledge', async (_req, res) => {
    const entries = await KnowledgeEntry.find().sort({ category: 1, title: 1 }).lean();
    res.json({ entries });
  });

  router.post('/knowledge', async (req, res) => {
    const parsed = createKbSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid knowledge entry payload.' });
      return;
    }
    const created = await KnowledgeEntry.create(parsed.data);
    res.status(201).json({ entry: created });
  });

  router.patch('/knowledge/:id', async (req, res) => {
    if (!Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ error: 'Invalid knowledge entry id' });
      return;
    }
    const parsed = toggleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Boolean `isActive` required.' });
      return;
    }
    const updated = await KnowledgeEntry.findByIdAndUpdate(
      req.params.id,
      { $set: { isActive: parsed.data.isActive } },
      { new: true }
    ).lean();
    if (!updated) {
      res.status(404).json({ error: 'Knowledge entry not found' });
      return;
    }
    res.json({ entry: updated });
  });

  return router;
}
