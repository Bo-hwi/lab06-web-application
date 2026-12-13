import type { PendingPost } from '../state/feedReducer';
import type { Post } from '../types/post';
import { EvidencePostCard } from './EvidencePostCard';

export interface PostStreamProps {
  posts: Post[];
  pending?: PendingPost[];
  currentUid: string | null;
  pendingVerifyId: string | null;
  onVerify: (post: Post) => void;
}

export function PostStream({ posts, pending = [], currentUid, pendingVerifyId, onVerify }: PostStreamProps) {
  if (posts.length === 0 && pending.length === 0) {
    return <p className="post-stream__empty">No evidence posts yet.</p>;
  }

  return (
    <ol className="post-stream">
      {pending.map((item) => (
        <li key={item.clientRequestId}>
          <article className="evidence-card evidence-card--pending" aria-busy="true">
            <header className="evidence-card__header">
              <h3 className="evidence-card__author">{item.username}</h3>
              <span className="evidence-card__badge">Posting…</span>
            </header>
            {item.previewUrl && (
              <img className="evidence-card__media" src={item.previewUrl} alt={item.caption} width={640} height={480} />
            )}
            <p className="evidence-card__caption">{item.caption}</p>
          </article>
        </li>
      ))}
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
