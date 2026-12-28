import cors from 'cors';
import express from 'express';
import dns from 'node:dns';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDatabase } from './config/db.js';
import { loadEnv } from './config/env.js';
import { globalErrorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { requireAuth } from './middleware/requireAuth.js';
import type { RequestWithRawBody } from './middleware/verifyMetaSignature.js';
import { JobWorker } from './queue/worker.js';
import { createAnalyticsRouter } from './routes/analytics.js';
import { createAuthRouter } from './routes/auth.js';
import { createAutomationRouter } from './routes/automation.js';
import { createChatsRouter } from './routes/chats.js';
import { createCommentsRouter } from './routes/comments.js';
import { createLeadsRouter } from './routes/leads.js';
import { createLegalRouter } from './routes/legal.js';
import { createLogsRouter } from './routes/logs.js';
import { createPostsRouter } from './routes/posts.js';
import { createRulesRouter } from './routes/rules.js';
import { createWebhookRouter } from './routes/webhooks.js';
import { ensureDefaultKnowledge } from './seed/seedKnowledge.js';
import { ensureDefaultRules } from './seed/seedRules.js';
import { CommentPoller } from './services/meta/commentPoller.js';
import { DmPoller } from './services/meta/dmPoller.js';
import { PostScheduler } from './services/meta/postScheduler.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(cors());
  app.use(
    express.json({
      limit: '50mb',
      verify: (req, _res, buf) => {
        (req as RequestWithRawBody).rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ extended: false }));

  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'apex-jee-ig-automation' });
  });

  app.use(createLegalRouter());
  app.use('/webhooks', createWebhookRouter());
  app.use('/api/auth', createAuthRouter());
  app.use('/api/chats', requireAuth, createChatsRouter());
  app.use('/api/leads', requireAuth, createLeadsRouter());
  app.use('/api', requireAuth, createRulesRouter());
  app.use('/api', requireAuth, createPostsRouter());
  app.use('/api', requireAuth, createLogsRouter());
  app.use('/api', requireAuth, createAnalyticsRouter());
  app.use('/api', requireAuth, createCommentsRouter());
  app.use('/api', requireAuth, createAutomationRouter());

  // Serve built React frontend in production when client/dist exists
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const clientDist = [
    path.resolve(currentDir, '../../client/dist'),
    path.resolve(process.cwd(), '../client/dist'),
    path.resolve(process.cwd(), 'client/dist'),
  ].find((dir) => fs.existsSync(dir));

  if (process.env.NODE_ENV === 'production' && clientDist) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (
        req.path.startsWith('/api') ||
        req.path.startsWith('/webhooks') ||
        req.path === '/health' ||
        req.path === '/privacy' ||
        req.path === '/terms' ||
        req.path.startsWith('/data-deletion')
      ) {
        next();
        return;
      }
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}

async function start() {
  dns.setDefaultResultOrder('ipv4first');
  const env = loadEnv();
  const worker = new JobWorker();
  const commentPoller = new CommentPoller();
  const dmPoller = new DmPoller();
  const postScheduler = new PostScheduler();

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
    postScheduler.start();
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
    postScheduler.stop();
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

if (process.env.NODE_ENV !== 'test') {
  process.on('unhandledRejection', (reason) => {
    console.error('[UnhandledRejection]', reason);
  });
  start().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
