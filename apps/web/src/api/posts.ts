import { apiBaseUrl } from '../lib/env';
import { PostListSchema, PostSchema } from '../types/post';
import type { Post } from '../types/post';
import { readError } from './http';

/** Loads the feed once. Checks `response.ok` and validates the body before it reaches React state. */
export async function fetchPosts(signal?: AbortSignal): Promise<Post[]> {
  const init: RequestInit = signal ? { signal } : {};
  const response = await fetch(`${apiBaseUrl}/api/v2/posts`, init);
  if (!response.ok) {
    throw new Error(`Could not load the feed (HTTP ${response.status})`);
  }
  const parsed = PostListSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new Error('The feed response did not match the post schema');
  }
  return parsed.data;
}

export interface CreatePostInput {
  caption: string;
  mediaUrl: string;
}

/** Step 3 of the upload flow: persist only the CDN URL and the caption. */
export async function createPost(input: CreatePostInput, idToken: string): Promise<Post> {
  const response = await fetch(`${apiBaseUrl}/api/v2/posts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw await readError(response);
  return PostSchema.parse(await response.json());
}
