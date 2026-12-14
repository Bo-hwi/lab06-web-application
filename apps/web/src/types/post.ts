import { z } from 'zod';

/**
 * Post contract shared by the REST response and the realtime payload (slide 23).
 * Zod 4 top-level formats (`z.url()`, `z.iso.datetime()`) replace the deprecated
 * `z.string().url()` / `z.string().datetime()` used on the slide.
 */
export const PostSchema = z.object({
  _id: z.string().min(1),
  authorUid: z.string().min(1),
  username: z.string().min(1),
  caption: z.string(),
  mediaUrl: z.url(),
  createdAt: z.iso.datetime(),
});

export const PostListSchema = z.array(PostSchema);

export type Post = z.infer<typeof PostSchema>;