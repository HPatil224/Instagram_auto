import cors from 'cors';
import express from 'express';
import { connectDatabase } from './config/db.js';
import { loadEnv } from './config/env.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'apex-jee-ig-automation' });
  });

  return app;
}

async function start() {
  const env = loadEnv();
  if (env.MONGODB_URI) {
    await connectDatabase(env.MONGODB_URI);
    console.log('Connected to MongoDB');
  } else {
    console.warn('MONGODB_URI is not set; running without database connection.');
  }

  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`Server listening on http://localhost:${env.PORT}`);
  });
}

if (process.env.NODE_ENV !== 'test') {
  start().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
