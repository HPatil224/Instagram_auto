import cors from 'cors';
import express from 'express';
import { connectDatabase } from './config/db.js';
import { loadEnv } from './config/env.js';
import type { RequestWithRawBody } from './middleware/verifyMetaSignature.js';
import { JobWorker } from './queue/worker.js';
import { createWebhookRouter } from './routes/webhooks.js';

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

  return app;
}

async function start() {
  const env = loadEnv();
  const worker = new JobWorker();

  if (env.MONGODB_URI) {
    await connectDatabase(env.MONGODB_URI);
    console.log('Connected to MongoDB');
    worker.start();
  } else {
    console.warn('MONGODB_URI is not set; running without database connection or job worker.');
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`Server listening on http://localhost:${env.PORT}`);
  });

  const shutdown = () => {
    worker.stop();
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
