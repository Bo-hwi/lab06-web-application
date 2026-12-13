import { apiBaseUrl } from '../lib/env';
import { PostListSchema, PostSchema } from '../types/post';
import type { Post } from '../types/post';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function readError(res: Response): Promise<ApiError> {
  let message = `Request failed with status ${res.status}`;
  try {
    const body: unknown = await res.json();
    if (typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string') {
      message = body.error;
    }
  } catch {
    // Non-JSON error body: keep the generic message.
  }
  return new ApiError(res.status, message);
}

export async function fetchPosts(signal?: AbortSignal): Promise<Post[]> {
  const res = await fetch(`${apiBaseUrl}/api/v2/posts`, signal ? { signal } : {});
  if (!res.ok) throw await readError(res);
  return PostListSchema.parse(await res.json());
}

export async function toggleVerify(postId: string, idToken: string): Promise<Post> {
  const res = await fetch(`${apiBaseUrl}/api/v2/posts/${encodeURIComponent(postId)}/verify`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) throw await readError(res);
  return PostSchema.parse(await res.json());
}
