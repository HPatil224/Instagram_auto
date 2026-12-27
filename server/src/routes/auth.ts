import { Router } from 'express';
import { z } from 'zod';
import { loadEnv } from '../config/env.js';
import {
  requireAuth,
  safeEqualStrings,
  signAuthToken,
  type AuthenticatedRequest,
} from '../middleware/requireAuth.js';

const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

export function createAuthRouter() {
  const router = Router();

  router.post('/login', (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    const env = loadEnv();
    if (!env.ADMIN_PASSWORD || !env.JWT_SECRET) {
      res.status(500).json({ error: 'Admin auth is not configured in .env.' });
      return;
    }

    const validUser = safeEqualStrings(parsed.data.username, env.ADMIN_USERNAME);
    const validPass = safeEqualStrings(parsed.data.password, env.ADMIN_PASSWORD);
    if (!validUser || !validPass) {
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    const token = signAuthToken(env.ADMIN_USERNAME, env.JWT_SECRET);
    res.json({ token, username: env.ADMIN_USERNAME });
  });

  router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ username: req.adminUser });
  });

  return router;
}
