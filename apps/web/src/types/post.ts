import { z } from 'zod';

/** Mirrors the API's PostDto. Every response is parsed with this before it reaches React state. */
export const PostSchema = z.object({
  _id: z.string().min(1),
  authorUid: z.string().min(1),
  username: z.string().min(1),
  caption: z.string(),
  mediaUrl: z.url(),
  clientRequestId: z.string().min(1),
  verifiedBy: z.array(z.string()),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const PostListSchema = z.array(PostSchema);

export type Post = z.infer<typeof PostSchema>;

export const StorySchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  date: z.iso.date(),
  summary: z.string().min(1),
  sourceUrl: z.url().optional(),
  sample: z.boolean(),
});

export type Story = z.infer<typeof StorySchema>;
