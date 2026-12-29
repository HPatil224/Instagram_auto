import { Router } from 'express';
import { z } from 'zod';
import { SpamRuleConfig } from '../models/index.js';
import {
  deleteIceBreakers,
  getMessengerProfile,
  setIceBreakers,
  setPersistentMenu,
} from '../services/meta/messengerProfile.js';

const iceBreakersSchema = z.object({
  items: z
    .array(
      z.object({
        question: z.string().trim().min(1).max(80),
        payload: z.string().trim().min(1).max(100),
      })
    )
    .min(1)
    .max(4),
});

const persistentMenuSchema = z.object({
  items: z
    .array(
      z.object({
        type: z.enum(['postback', 'web_url']),
        title: z.string().trim().min(1).max(30),
        payload: z.string().trim().optional(),
        url: z.string().url().optional(),
      })
    )
    .min(1)
    .max(5),
});

const spamSchema = z.object({
  enabled: z.boolean(),
  blockedTerms: z.array(z.string().trim().min(1)).max(50),
});

const followGateSchema = z.object({
  enabled: z.boolean(),
  message: z.string().trim().min(10).max(500),
});

export interface AutomationRouterDeps {
  getProfile: typeof getMessengerProfile;
  saveIceBreakers: typeof setIceBreakers;
  clearIceBreakers: typeof deleteIceBreakers;
  saveMenu: typeof setPersistentMenu;
}

const defaultDeps: AutomationRouterDeps = {
  getProfile: getMessengerProfile,
  saveIceBreakers: setIceBreakers,
  clearIceBreakers: deleteIceBreakers,
  saveMenu: setPersistentMenu,
};

export function createAutomationRouter(deps: AutomationRouterDeps = defaultDeps) {
  const router = Router();

  router.get('/automation/messenger-profile', async (_req, res) => {
    const profileRes = await deps.getProfile();
    if (!profileRes.ok) {
      res.status(502).json({ error: profileRes.error ?? 'Failed to load messenger profile' });
      return;
    }

    const row = profileRes.data?.data?.[0];
    const iceBreakers = row?.ice_breakers?.[0]?.call_to_actions ?? [];
    const persistentMenu = row?.persistent_menu?.[0]?.call_to_actions ?? [];
    res.json({ iceBreakers, persistentMenu });
  });

  router.put('/automation/ice-breakers', async (req, res) => {
    const parsed = iceBreakersSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide 1 to 4 valid ice breaker questions.' });
      return;
    }

    const metaRes = await deps.saveIceBreakers(parsed.data.items);
    if (!metaRes.ok) {
      res.status(502).json({ error: metaRes.error ?? 'Meta rejected ice breakers update' });
      return;
    }
    res.json({ ok: true, iceBreakers: parsed.data.items });
  });

  router.delete('/automation/ice-breakers', async (_req, res) => {
    const metaRes = await deps.clearIceBreakers();
    if (!metaRes.ok) {
      res.status(502).json({ error: metaRes.error ?? 'Meta failed to clear ice breakers' });
      return;
    }
    res.json({ ok: true });
  });

  router.put('/automation/persistent-menu', async (req, res) => {
    const parsed = persistentMenuSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide 1 to 5 valid persistent menu items.' });
      return;
    }

    const metaRes = await deps.saveMenu(parsed.data.items);
    if (!metaRes.ok) {
      res.status(502).json({ error: metaRes.error ?? 'Meta rejected persistent menu update' });
      return;
    }
    res.json({ ok: true, persistentMenu: parsed.data.items });
  });

  router.get('/automation/spam-shield', async (_req, res) => {
    const cfg =
      (await SpamRuleConfig.findOne({ key: 'default' }).lean()) ??
      (await SpamRuleConfig.create({ key: 'default' })).toObject();
    res.json({ config: cfg });
  });

  router.put('/automation/spam-shield', async (req, res) => {
    const parsed = spamSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid spam shield settings.' });
      return;
    }

    const updated = await SpamRuleConfig.findOneAndUpdate(
      { key: 'default' },
      { $set: { enabled: parsed.data.enabled, blockedTerms: parsed.data.blockedTerms } },
      { upsert: true, new: true }
    ).lean();

    res.json({ config: updated });
  });

  router.get('/automation/follow-gate', async (_req, res) => {
    const cfg =
      (await SpamRuleConfig.findOne({ key: 'default' }).lean()) ??
      (await SpamRuleConfig.create({ key: 'default' })).toObject();
    res.json({
      config: {
        enabled: cfg.followGateEnabled ?? true,
        message: cfg.followGateMessage,
      },
    });
  });

  router.put('/automation/follow-gate', async (req, res) => {
    const parsed = followGateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid follow gate settings.' });
      return;
    }

    const updated = await SpamRuleConfig.findOneAndUpdate(
      { key: 'default' },
      {
        $set: {
          followGateEnabled: parsed.data.enabled,
          followGateMessage: parsed.data.message,
        },
      },
      { upsert: true, new: true }
    ).lean();

    res.json({
      config: {
        enabled: updated.followGateEnabled ?? true,
        message: updated.followGateMessage,
      },
    });
  });

  return router;
}
