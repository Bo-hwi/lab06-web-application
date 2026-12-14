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

/** A dated case-timeline entry for the Stories strip. `sample: true` marks placeholder content. */
export const StorySchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  date: z.iso.date(),
  summary: z.string().min(1),
  sourceUrl: z.url().optional(),
  sample: z.boolean(),
});

export type Story = z.infer<typeof StorySchema>;

/** Sprint 1 component contracts (slide 9): derived from the Zod types, never hand-duplicated. */
export interface PostProps {
  post: Post;
}

export interface StoryProps {
  story: Story;
  expanded: boolean;
  controlsId: string;
  onToggle: (id: string) => void;
}