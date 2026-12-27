import cors from 'cors';
import express from 'express';
import { connectDatabase } from './config/db.js';
import { loadEnv } from './config/env.js';
import type { RequestWithRawBody } from './middleware/verifyMetaSignature.js';
import { requireAuth } from './middleware/requireAuth.js';
import { JobWorker } from './queue/worker.js';
import { createAuthRouter } from './routes/auth.js';
import { createChatsRouter } from './routes/chats.js';
import { createLeadsRouter } from './routes/leads.js';
import { createRulesRouter } from './routes/rules.js';
import { createWebhookRouter } from './routes/webhooks.js';
import { ensureDefaultKnowledge } from './seed/seedKnowledge.js';
import { ensureDefaultRules } from './seed/seedRules.js';
import { CommentPoller } from './services/meta/commentPoller.js';
import { DmPoller } from './services/meta/dmPoller.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(
    express.json({
      verify: (req, _res, buf) => {
        (req as RequestWithRawBody).rawBody = buf;
      },
    })
  );

  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'apex-jee-ig-automation' });
  });

  app.use('/webhooks', createWebhookRouter());
  app.use('/api/auth', createAuthRouter());
  app.use('/api/chats', requireAuth, createChatsRouter());
  app.use('/api/leads', requireAuth, createLeadsRouter());
  app.use('/api', requireAuth, createRulesRouter());

  return app;
}

async function start() {
  const env = loadEnv();
  const worker = new JobWorker();
  const commentPoller = new CommentPoller();
  const dmPoller = new DmPoller();

  if (env.MONGODB_URI) {
    await connectDatabase(env.MONGODB_URI);
    console.log('Connected to MongoDB');
    const [seededRules, seededKb] = await Promise.all([
      ensureDefaultRules(),
      ensureDefaultKnowledge(),
    ]);
    if (seededRules > 0 || seededKb > 0) {
      console.log(`Seeded ${seededRules} rule(s) and ${seededKb} knowledge entry(ies).`);
    }
    worker.start();
    commentPoller.start(env.COMMENT_POLL_INTERVAL_MINUTES);
    dmPoller.start(env.COMMENT_POLL_INTERVAL_MINUTES);
  } else {
    console.warn('MONGODB_URI is not set; running without database connection or job worker.');
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`Server listening on http://localhost:${env.PORT}`);
  });

  const shutdown = () => {
    worker.stop();
    commentPoller.stop();
    dmPoller.stop();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

if (process.env.NODE_ENV !== 'test') {
  start().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
