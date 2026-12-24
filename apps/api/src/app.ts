import express from 'express';
import type { Express } from 'express';
import { createCors } from './middleware/cors.js';
import { createMemoryRateLimiter } from './middleware/rateLimit.js';
import type { RateLimiter } from './middleware/rateLimit.js';
import { errorHandler } from './middleware/errorHandler.js';
import { securityHeaders } from './middleware/securityHeaders.js';
import { createAuthGuard } from './middleware/verifyFirebaseToken.js';
import type { VerifyIdToken } from './middleware/verifyFirebaseToken.js';
import type { RbacService } from './rbac/rbacService.js';
import { createAdminRouter } from './routes/admin.js';
import { createAvatarRouter } from './routes/avatar.js';
import type { UploadAvatar } from './routes/avatar.js';
import { createMediaRouter } from './routes/media.js';
import type { CloudinaryConfig } from './routes/media.js';
import { noopPublisher } from './realtime.js';
import type { PublishPost } from './realtime.js';
import { createPostsRouter } from './routes/posts.js';
import { createTalliesRouter } from './routes/tallies.js';

export interface AppDeps {
  verifyIdToken: VerifyIdToken;
  cloudinary: CloudinaryConfig;
  uploadAvatar: UploadAvatar;
  publishPost?: PublishPost;
  /** Web origins allowed to call the API from a browser (CLIENT_ORIGIN, comma-separated). */
  allowedOrigins?: readonly string[];
  /** Role governance in PostgreSQL. Without it (no DATABASE_URL) the admin routes do not exist. */
  rbac?: RbacService;
  /** Upload signatures per user. Default: 20 per minute, in memory. */
  signLimiter?: RateLimiter;
}

export function createApp(deps: AppDeps): Express {
  const app = express();
  // First, so that preflights, which createCors answers itself, carry the headers too.
  app.use(securityHeaders);
  app.use(createCors(deps.allowedOrigins ?? []));
  app.use(express.json({ limit: '100kb' }));

  const signLimiter = deps.signLimiter ?? createMemoryRateLimiter({ limit: 20, windowMs: 60_000 });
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
  app.use('/api/v2/media', createMediaRouter(requireAuth, deps.cloudinary, signLimiter));
  app.use('/api/v2', createTalliesRouter(requireAuth));
  if (deps.rbac) app.use('/api/v2/admin', createAdminRouter(requireAuth, deps.rbac));
  app.use('/api/v2/users', createAvatarRouter(requireAuth, deps.uploadAvatar));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use(errorHandler);

  return app;
}
