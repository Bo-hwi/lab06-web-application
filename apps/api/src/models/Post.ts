import { Schema, model } from 'mongoose';
import type { InferSchemaType, Types } from 'mongoose';

const postSchema = new Schema(
  {
    authorUid: { type: String, required: true, index: true },
    username: { type: String, required: true, trim: true, maxlength: 100 },
    caption: { type: String, required: true, trim: true, minlength: 1, maxlength: 500 },
    mediaUrl: { type: String, required: true },
    clientRequestId: { type: String, required: true, unique: true },
    verifiedBy: { type: [String], default: [] },
  },
  { timestamps: true },
);

// Feed query sorts newest first; a single-field index can be scanned in either direction.
postSchema.index({ createdAt: -1 });

export type PostFields = InferSchemaType<typeof postSchema>;
export type PostRecord = PostFields & { _id: Types.ObjectId };

export const PostModel = model('Post', postSchema);

export interface PostDto {
  _id: string;
  authorUid: string;
  username: string;
  caption: string;
  mediaUrl: string;
  clientRequestId: string;
  verifiedBy: string[];
  createdAt: string;
  updatedAt: string;
}

export function toPostDto(post: PostRecord): PostDto {
  return {
    _id: post._id.toString(),
    authorUid: post.authorUid,
    username: post.username,
    caption: post.caption,
    mediaUrl: post.mediaUrl,
    clientRequestId: post.clientRequestId,
    verifiedBy: [...post.verifiedBy],
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
  };
}