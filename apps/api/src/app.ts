import express from 'express';
import type { Express } from 'express';
import { createCors } from './middleware/cors.js';
import { errorHandler } from './middleware/errorHandler.js';
import { securityHeaders } from './middleware/securityHeaders.js';
import { createAuthGuard } from './middleware/verifyFirebaseToken.js';
import type { VerifyIdToken } from './middleware/verifyFirebaseToken.js';
import { createAvatarRouter } from './routes/avatar.js';
import type { UploadAvatar } from './routes/avatar.js';
import { createMediaRouter } from './routes/media.js';
import type { CloudinaryConfig } from './routes/media.js';
import { noopPublisher } from './realtime.js';
import type { PublishPost } from './realtime.js';
import { createPostsRouter } from './routes/posts.js';

export interface AppDeps {
  verifyIdToken: VerifyIdToken;
  cloudinary: CloudinaryConfig;
  uploadAvatar: UploadAvatar;
  publishPost?: PublishPost;
  /** Web origins allowed to call the API from a browser (CLIENT_ORIGIN, comma-separated). */
  allowedOrigins?: readonly string[];
}

export function createApp(deps: AppDeps): Express {
  const app = express();
  // First, so that preflights, which createCors answers itself, carry the headers too.
  app.use(securityHeaders);
  app.use(createCors(deps.allowedOrigins ?? []));
  app.use(express.json({ limit: '100kb' }));

  const requireAuth = createAuthGuard(deps.verifyIdToken);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use(
    '/api/v2/posts',
    createPostsRouter(requireAuth, {
      cloudName: deps.cloudinary.cloudName,
      publishPost: deps.publishPost ?? noopPublisher,
    }),
  );
  app.use('/api/v2/media', createMediaRouter(requireAuth, deps.cloudinary));
  app.use('/api/v2/users', createAvatarRouter(requireAuth, deps.uploadAvatar));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use(errorHandler);

  return app;
}
