import express from 'express';
import type { Express } from 'express';
import { errorHandler } from './middleware/errorHandler.js';
import { createAuthGuard } from './middleware/verifyFirebaseToken.js';
import type { VerifyIdToken } from './middleware/verifyFirebaseToken.js';
import { createPostsRouter } from './routes/posts.js';

export interface AppDeps {
  verifyIdToken: VerifyIdToken;
}

export function createApp(deps: AppDeps): Express {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  const requireAuth = createAuthGuard(deps.verifyIdToken);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/v2/posts', createPostsRouter(requireAuth));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use(errorHandler);

  return app;
}