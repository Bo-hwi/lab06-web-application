import type { Post } from '../types/post';
import { EvidencePostCard } from './EvidencePostCard';

export interface PostStreamProps {
  posts: Post[];
}

export function PostStream({ posts }: PostStreamProps) {
  if (posts.length === 0) {
    return <p className="post-stream__empty">No evidence posts yet.</p>;
  }

  return (
    <ol className="post-stream">
      {/* The key belongs here, where the list is built, and uses the stable database id. */}
      {posts.map((post) => (
        <li key={post._id}>
          <EvidencePostCard post={post} />
        </li>
      ))}
    </ol>
  );
}