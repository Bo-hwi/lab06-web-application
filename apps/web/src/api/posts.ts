import { apiBaseUrl } from '../lib/env';
import { PostListSchema } from '../types/post';
import type { Post } from '../types/post';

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