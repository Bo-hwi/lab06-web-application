import { useId, useState } from 'react';
import type { PostProps } from '../types/post';

const dateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });

/**
 * One evidence post. Every action is a real <button> (keyboard and screen-reader accessible),
 * never a clickable <div className="post__option">, and no console.log sits inside the JSX.
 */
export function EvidencePostCard({ post }: PostProps) {
  const headingId = useId();
  const [liked, setLiked] = useState(false);
  const [verified, setVerified] = useState(false);
  const [shared, setShared] = useState(false);

  async function handleShare() {
    try {
      await navigator.clipboard.writeText(post.mediaUrl);
      setShared(true);
    } catch {
      setShared(false);
    }
  }

  return (
    <article className="evidence-card" aria-labelledby={headingId}>
      <header className="evidence-card__header">
        <h3 id={headingId} className="evidence-card__author">
          {post.username}
        </h3>
        <time dateTime={post.createdAt}>{dateFormatter.format(new Date(post.createdAt))} UTC</time>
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
        <button
          type="button"
          aria-pressed={liked}
          aria-label={liked ? `Unlike evidence from ${post.username}` : `Like evidence from ${post.username}`}
          onClick={() => setLiked((value) => !value)}
        >
          {liked ? 'Liked' : 'Like'}
        </button>
        <button
          type="button"
          aria-pressed={verified}
          aria-label={verified ? `Remove verification of evidence from ${post.username}` : `Verify evidence from ${post.username}`}
          onClick={() => setVerified((value) => !value)}
        >
          {verified ? 'Verified' : 'Verify'}
        </button>
        <button
          type="button"
          aria-pressed={shared}
          aria-label={shared ? `Link copied for evidence from ${post.username}` : `Share evidence from ${post.username}`}
          onClick={() => void handleShare()}
        >
          {shared ? 'Link copied' : 'Share'}
        </button>
      </div>
    </article>
  );
}