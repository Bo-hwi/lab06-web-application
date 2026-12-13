import { Router } from 'express';
import type { RequestHandler } from 'express';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { HttpError } from '../middleware/httpError.js';
import { PostModel, toPostDto } from '../models/Post.js';
import type { PostRecord } from '../models/Post.js';
import type { PublishPost } from '../realtime.js';

export const CreatePostSchema = z.object({
  caption: z.string().trim().min(1).max(500),
  mediaUrl: z.url({ protocol: /^https$/ }),
  clientRequestId: z.uuid(),
});

const FEED_LIMIT = 20;

export interface PostsRouterOptions {
  cloudName: string;
  publishPost: PublishPost;
}

/** Only accept media that was uploaded to our Cloudinary account, inside the caller's own folder. */
function isOwnEvidenceUrl(mediaUrl: string, cloudName: string, uid: string): boolean {
  const url = new URL(mediaUrl);
  return (
    url.hostname === 'res.cloudinary.com' &&
    url.pathname.startsWith(`/${cloudName}/image/upload/`) &&
    url.pathname.includes(`/evidence-feed/${uid}/`)
  );
}

function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === 11000;
}

export function createPostsRouter(requireAuth: RequestHandler, options: PostsRouterOptions): Router {
  const router = Router();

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

    const existing = await PostModel.findOne({ clientRequestId: body.clientRequestId }).lean<PostRecord>();
    if (existing) {
      if (existing.authorUid !== user.uid) throw new HttpError(409, 'clientRequestId already used');
      res.status(200).json(toPostDto(existing));
      return;
    }

    try {
      const created = await PostModel.create({
        ...body,
        authorUid: user.uid,
        username: user.name ?? user.email ?? user.uid,
      });
      const dto = toPostDto(created.toObject<PostRecord>());
      res.status(201).json(dto);
      // Broadcast only after MongoDB accepted the write. A realtime failure must not fail the request.
      options.publishPost(dto).catch((err: unknown) => {
        console.error('[api] realtime publish failed', err);
      });
    } catch (err) {
      // Two identical requests raced past findOne; the unique index decides the winner.
      if (!isDuplicateKeyError(err)) throw err;
      const winner = await PostModel.findOne({ clientRequestId: body.clientRequestId }).lean<PostRecord>();
      if (!winner) throw err;
      res.status(200).json(toPostDto(winner));
    }
  });

  router.post('/:id/verify', requireAuth, async (req, res) => {
    const user = req.user;
    if (!user) throw new HttpError(401, 'Not authenticated');

    const { id } = req.params;
    if (typeof id !== 'string' || !isValidObjectId(id)) throw new HttpError(400, 'Invalid post id');

    // Toggle: remove the uid if present, otherwise add it.
    const removed = await PostModel.findOneAndUpdate(
      { _id: id, verifiedBy: user.uid },
      { $pull: { verifiedBy: user.uid } },
      { new: true },
    ).lean<PostRecord>();

    const updated =
      removed ??
      (await PostModel.findByIdAndUpdate(id, { $addToSet: { verifiedBy: user.uid } }, { new: true }).lean<PostRecord>());

    if (!updated) throw new HttpError(404, 'Post not found');
    res.json(toPostDto(updated));
  });

  return router;
}
