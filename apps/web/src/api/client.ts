import { apiBaseUrl } from '../lib/env';
import { z } from 'zod';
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

export const UploadSignatureSchema = z.object({
  cloudName: z.string().min(1),
  apiKey: z.string().min(1),
  timestamp: z.number().int(),
  folder: z.string().min(1),
  allowedFormats: z.string().min(1),
  signature: z.string().min(1),
});

export type UploadSignature = z.infer<typeof UploadSignatureSchema>;

export async function requestUploadSignature(
  meta: { mimeType: string; size: number },
  idToken: string,
): Promise<UploadSignature> {
  const res = await fetch(`${apiBaseUrl}/api/v2/media/sign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify(meta),
  });
  if (!res.ok) throw await readError(res);
  return UploadSignatureSchema.parse(await res.json());
}

export interface CreatePostInput {
  caption: string;
  mediaUrl: string;
  clientRequestId: string;
}

export async function createPost(input: CreatePostInput, idToken: string): Promise<Post> {
  const res = await fetch(`${apiBaseUrl}/api/v2/posts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw await readError(res);
  return PostSchema.parse(await res.json());
}
