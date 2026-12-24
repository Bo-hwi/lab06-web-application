import { useState } from 'react';
import { toggleVerify } from './api/client';
import { EvidenceUploadForm } from './components/EvidenceUploadForm';
import { PostStream } from './components/PostStream';
import { SignInDialog } from './components/SignInDialog';
import { StoriesStrip } from './components/StoriesStrip';
import { stories } from './data/stories';
import { useAuth } from './hooks/useAuth';
import { useFeed } from './hooks/useFeed';
import { usePusherDelta } from './hooks/usePusherDelta';
import { useSubmissionQueue } from './hooks/useSubmissionQueue';
import type { AuthClient } from './lib/authClient';
import type { PusherClientConfig } from './lib/env';
import type { SubmissionStore } from './lib/offlineQueue';
import type { Post } from './types/post';

export interface AppProps {
  authClient: AuthClient;
  realtime?: PusherClientConfig | null;
  /** Unsent submissions (IndexedDB in the browser). Null turns the offline queue off. */
  submissionStore?: SubmissionStore | null;
}

export function App({ authClient, realtime = null, submissionStore = null }: AppProps) {
  const auth = useAuth(authClient);
  const [feed, dispatch] = useFeed();
  usePusherDelta(dispatch, realtime);
  const [pendingVerifyId, setPendingVerifyId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const currentUid = auth.user?.uid ?? null;
  const queue = useSubmissionQueue(submissionStore, authClient, dispatch, currentUid);

  async function handleVerify(post: Post) {
    const token = await authClient.getIdToken();
    if (!token) {
      setNotice('Sign in to verify evidence.');
      return;
    }
    setPendingVerifyId(post._id);
    try {
      const updated = await toggleVerify(post._id, token);
      dispatch({ type: 'POST_UPDATED', post: updated });
      setNotice('');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not update verification.');
    } finally {
      setPendingVerifyId(null);
    }
  }

  // Unsent cards live on this device, so they must stay visible while the feed is loading or unavailable.
  const showStream = feed.status === 'ready' || feed.posts.length > 0 || feed.pending.length > 0;

  return (
    <>
      <header className="app-header">
        <h1>#JusticeForHimassTanVuu Evidence Feed</h1>
        <div className="app-header__auth">
          {auth.user ? (
            <>
              <span>Signed in as {auth.user.displayName}</span>
              <button type="button" onClick={() => void authClient.signOut()}>
                Sign out
              </button>
            </>
          ) : (
            <SignInDialog authClient={authClient} />
          )}
        </div>
      </header>

      <main className="app-main">
        <StoriesStrip title="Case timeline" stories={stories} />

        <EvidenceUploadForm
          authClient={authClient}
          uid={currentUid}
          username={auth.user?.displayName ?? null}
          dispatch={dispatch}
          store={submissionStore}
        />

        <section aria-labelledby="feed-heading">
          <h2 id="feed-heading">Evidence posts</h2>
          <p className="feed-disclaimer">
            Community submissions are unverified. Demo data is labelled SAMPLE and is not real evidence.
          </p>
          <p role="status" className="feed-notice">
            {notice}
          </p>
          {feed.status === 'loading' && <p>Loading evidence…</p>}
          {feed.status === 'error' && <p role="alert">Could not load the feed: {feed.error}</p>}
          {showStream && (
            <PostStream
              posts={feed.posts}
              pending={feed.pending}
              currentUid={currentUid}
              pendingVerifyId={pendingVerifyId}
              onVerify={(post) => void handleVerify(post)}
              onRetry={(id) => void queue.retry(id)}
              onDiscard={(id) => void queue.discard(id)}
            />
          )}
        </section>
      </main>
    </>
  );
}
