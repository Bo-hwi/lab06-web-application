import { createPost, requestUploadSignature } from '../api/client';
import type { Post } from '../types/post';
import { uploadToCloudinary } from './cloudinaryUpload';

export type SendPhase = 'signing' | 'uploading' | 'saving';

export interface SendInput {
  clientRequestId: string;
  caption: string;
  file: Blob;
}

export interface SendCallbacks {
  onPhase?: (phase: SendPhase) => void;
  onProgress?: (percent: number) => void;
}

/**
 * Sign → upload straight to Cloudinary → save the post.
 * Safe to repeat with the same clientRequestId: the API stores it under a unique index and answers a repeat with the
 * existing post (HTTP 200), so a retry after a lost response never creates a second post.
 */
export async function sendSubmission(input: SendInput, token: string, callbacks: SendCallbacks = {}): Promise<Post> {
  callbacks.onPhase?.('signing');
  const signature = await requestUploadSignature({ mimeType: input.file.type, size: input.file.size }, token);

  callbacks.onPhase?.('uploading');
  const mediaUrl = await uploadToCloudinary(input.file, signature, callbacks.onProgress ?? (() => {}));

  callbacks.onPhase?.('saving');
  return createPost({ caption: input.caption, mediaUrl, clientRequestId: input.clientRequestId }, token);
}
