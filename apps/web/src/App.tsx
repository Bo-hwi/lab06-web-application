import { EvidenceUploadForm } from './components/EvidenceUploadForm';
import { PostStream } from './components/PostStream';
import { SignInDialog } from './components/SignInDialog';
import { StoriesStrip } from './components/StoriesStrip';
import { stories } from './data/stories';
import { useAuth } from './hooks/useAuth';
import { useFeed } from './hooks/useFeed';
import { usePusherDelta } from './hooks/usePusherDelta';
import type { AuthClient } from './lib/authClient';
import type { PusherClientConfig } from './lib/env';

export interface AppProps {
  authClient: AuthClient;
  realtime?: PusherClientConfig | null;
}

export function App({ authClient, realtime = null }: AppProps) {
  const auth = useAuth(authClient);
  const [feed, dispatch] = useFeed();
  usePusherDelta(dispatch, realtime);

  return (
    <>
      <header className="app-header">
        <h1>#JusticeForHimassTanVuu Evidence Feed</h1>
        <div className="app-header__auth">
          {auth.status === 'loading' && <span>Checking sign-in...</span>}
          {auth.status === 'ready' && auth.user && (
            <>
              <span>Signed in as {auth.user.displayName}</span>
              <button type="button" onClick={() => void authClient.signOut()}>
                Sign out
              </button>
            </>
          )}
          {auth.status === 'ready' && !auth.user && <SignInDialog authClient={authClient} />}
        </div>
      </header>

      <main className="app-main">
        <StoriesStrip title="Case timeline" stories={stories} />

        <EvidenceUploadForm authClient={authClient} signedIn={auth.user !== null} dispatch={dispatch} />

        <section aria-labelledby="feed-heading">
          <h2 id="feed-heading">Evidence posts</h2>
          <p className="feed-disclaimer">
            Community submissions are unverified. Demo data is labelled SAMPLE and is not real evidence.
          </p>
          {feed.status === 'loading' && <p>Loading evidence...</p>}
          {feed.status === 'error' && <p role="alert">Could not load the feed: {feed.error}</p>}
          {feed.status === 'ready' && <PostStream posts={feed.posts} />}
        </section>
      </main>
    </>
  );
}