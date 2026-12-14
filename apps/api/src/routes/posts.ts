import { Router } from 'express';
import { PostModel, toPostDto } from '../models/Post.js';
import type { PostRecord } from '../models/Post.js';

export const FEED_LIMIT = 20;

export function createPostsRouter(): Router {
  const router = Router();

  // Express 5: if this promise rejects, the error goes straight to errorHandler.
  router.get('/', async (_req, res) => {
    const posts = await PostModel.find().sort({ createdAt: -1 }).limit(FEED_LIMIT).lean<PostRecord[]>();
    res.json(posts.map(toPostDto));
  });

  return router;
}
