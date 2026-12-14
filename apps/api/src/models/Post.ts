import { Schema, model } from 'mongoose';
import type { InferSchemaType, Types } from 'mongoose';

const postSchema = new Schema(
  {
    authorUid: { type: String, required: true },
    username: { type: String, required: true, trim: true, maxlength: 100 },
    caption: { type: String, required: true, trim: true, minlength: 1, maxlength: 500 },
    mediaUrl: { type: String, required: true },
  },
  { timestamps: true },
);

// Feed query: newest first.
postSchema.index({ createdAt: -1 });
// Per-author timeline: equality on authorUid, then newest first.
postSchema.index({ authorUid: 1, createdAt: -1 });

export type PostFields = InferSchemaType<typeof postSchema>;
export type PostRecord = PostFields & { _id: Types.ObjectId };

export const PostModel = model('Post', postSchema);

/** JSON shape sent to the browser; matches `PostSchema` in apps/web/src/types/post.ts. */
export interface PostDto {
  _id: string;
  authorUid: string;
  username: string;
  caption: string;
  mediaUrl: string;
  createdAt: string;
}

export function toPostDto(post: PostRecord): PostDto {
  return {
    _id: post._id.toString(),
    authorUid: post.authorUid,
    username: post.username,
    caption: post.caption,
    mediaUrl: post.mediaUrl,
    createdAt: post.createdAt.toISOString(),
  };
}
