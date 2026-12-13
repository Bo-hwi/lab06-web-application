import type { Post } from '../types/post';
import { EvidencePostCard } from './EvidencePostCard';

export interface PostStreamProps {
  posts: Post[];
  currentUid: string | null;
  pendingVerifyId: string | null;
  onVerify: (post: Post) => void;
}

export function PostStream({ posts, currentUid, pendingVerifyId, onVerify }: PostStreamProps) {
  if (posts.length === 0) {
    return <p className="post-stream__empty">No evidence posts yet.</p>;
  }

  return (
    <ol className="post-stream">
      {/* The key belongs here, where the list is built — not on the <article> inside the card (slide 30). */}
      {posts.map((post) => (
        <li key={post._id}>
          <EvidencePostCard
            post={post}
            currentUid={currentUid}
            verifyPending={pendingVerifyId === post._id}
            onVerify={onVerify}
          />
        </li>
      ))}
    </ol>
  );
}
