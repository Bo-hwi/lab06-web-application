import { useId, useState } from 'react';
import type { Post } from '../types/post';

export interface EvidencePostCardProps {
  post: Post;
  currentUid: string | null;
  verifyPending: boolean;
  onVerify: (post: Post) => void;
}

const dateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

export function EvidencePostCard({ post, currentUid, verifyPending, onVerify }: EvidencePostCardProps) {
  const headingId = useId();
  const [liked, setLiked] = useState(false);
  const [shareStatus, setShareStatus] = useState('');

  // Verified state comes from the server (verifiedBy), so it survives a reload.
  const verifiedByMe = currentUid !== null && post.verifiedBy.includes(currentUid);
  const verifyCount = post.verifiedBy.length;

  async function handleShare() {
    const url = post.mediaUrl;
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: `Evidence from ${post.username}`, url });
        setShareStatus('Shared');
      } else {
        await navigator.clipboard.writeText(url);
        setShareStatus('Link copied');
      }
    } catch {
      setShareStatus('Could not share');
    }
  }

  return (
    <article className="evidence-card" aria-labelledby={headingId}>
      <header className="evidence-card__header">
        <h3 id={headingId} className="evidence-card__author">
          {post.username}
        </h3>
        <time dateTime={post.createdAt}>{dateFormatter.format(new Date(post.createdAt))}</time>
      </header>

      <img
        className="evidence-card__media"
        src={post.mediaUrl}
        alt={post.caption}
        loading="lazy"
        decoding="async"
        width={640}
        height={480}
      />

      <p className="evidence-card__caption">{post.caption}</p>

      <div className="evidence-card__actions">
        <button type="button" aria-pressed={liked} onClick={() => setLiked((value) => !value)}>
          {liked ? 'Liked' : 'Like'}
        </button>
        <button
          type="button"
          aria-pressed={verifiedByMe}
          aria-label={`${verifiedByMe ? 'Remove your verification' : 'Verify evidence'} (${verifyCount} verified)`}
          disabled={currentUid === null || verifyPending}
          onClick={() => onVerify(post)}
        >
          {verifiedByMe ? 'Verified' : 'Verify'} · {verifyCount}
        </button>
        <button type="button" aria-label={`Share evidence from ${post.username}`} onClick={() => void handleShare()}>
          Share
        </button>
        <span role="status" className="evidence-card__status">
          {shareStatus}
        </span>
      </div>
    </article>
  );
}
