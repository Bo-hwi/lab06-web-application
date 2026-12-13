import { Router } from 'express';
import type { RequestHandler } from 'express';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { HttpError } from '../middleware/httpError.js';
import { PostModel, toPostDto } from '../models/Post.js';
import type { PostRecord } from '../models/Post.js';

export const CreatePostSchema = z.object({
  caption: z.string().trim().min(1).max(500),
  mediaUrl: z.url({ protocol: /^https$/ }),
  clientRequestId: z.uuid(),
});

const FEED_LIMIT = 20;

function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === 11000;
}

export function createPostsRouter(requireAuth: RequestHandler): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    const posts = await PostModel.find().sort({ createdAt: -1 }).limit(FEED_LIMIT).lean<PostRecord[]>();
    res.json(posts.map(toPostDto));
  });

  router.post('/', requireAuth, async (req, res) => {
    const user = req.user;
    if (!user) throw new HttpError(401, 'Not authenticated');

    const body = CreatePostSchema.parse(req.body);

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
      res.status(201).json(toPostDto(created.toObject<PostRecord>()));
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