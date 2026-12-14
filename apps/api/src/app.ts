import express from 'express';
import type { Express } from 'express';
import { errorHandler } from './middleware/errorHandler.js';
import { createPostsRouter } from './routes/posts.js';

export function createApp(): Express {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/v2/posts', createPostsRouter());

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use(errorHandler);

  return app;
}
