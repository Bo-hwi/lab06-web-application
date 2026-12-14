import { Router } from 'express';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { HttpError } from '../middleware/httpError.js';
import { PostModel, toPostDto } from '../models/Post.js';
import type { PostRecord } from '../models/Post.js';
import { evidenceFolder } from './media.js';

export const FEED_LIMIT = 20;

export const CreatePostSchema = z.object({
  caption: z.string().trim().min(1).max(500),
  mediaUrl: z.url({ protocol: /^https$/ }),
});

/** Only accept media uploaded to our Cloudinary cloud, inside the caller's own folder. */
function isOwnEvidenceUrl(mediaUrl: string, cloudName: string, uid: string): boolean {
  const url = new URL(mediaUrl);
  return (
    url.hostname === 'res.cloudinary.com' &&
    url.pathname.startsWith(`/${cloudName}/image/upload/`) &&
    url.pathname.includes(`/${evidenceFolder(uid)}/`)
  );
}

export interface PostsRouterOptions {
  cloudName: string;
}

export function createPostsRouter(requireAuth: RequestHandler, options: PostsRouterOptions): Router {
  const router = Router();

  // Express 5: if this promise rejects, the error goes straight to errorHandler.
  router.get('/', async (_req, res) => {
    const posts = await PostModel.find().sort({ createdAt: -1 }).limit(FEED_LIMIT).lean<PostRecord[]>();
    res.json(posts.map(toPostDto));
  });

  router.post('/', requireAuth, async (req, res) => {
    const user = req.user;
    if (!user) throw new HttpError(401, 'Not authenticated');

    const body = CreatePostSchema.parse(req.body);
    if (!isOwnEvidenceUrl(body.mediaUrl, options.cloudName, user.uid)) {
      throw new HttpError(400, 'mediaUrl must point to your own evidence folder on Cloudinary');
    }

    // Author fields come from the verified token, never from the request body.
    const created = await PostModel.create({
      caption: body.caption,
      mediaUrl: body.mediaUrl,
      authorUid: user.uid,
      username: user.name ?? user.email ?? user.uid,
    });
    res.status(201).json(toPostDto(created.toObject<PostRecord>()));
  });

  return router;
}
