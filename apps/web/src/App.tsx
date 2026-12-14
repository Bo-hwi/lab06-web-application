import { SignInDialog } from './components/SignInDialog';
import { useAuth } from './hooks/useAuth';
import type { AuthClient } from './lib/authClient';

export interface AppProps {
  authClient: AuthClient;
}

export function App({ authClient }: AppProps) {
  const auth = useAuth(authClient);

  return (
    <>
      <header className="app-header">
        <h1>Evidence Feed</h1>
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
      <main>
        <p>The feed arrives in Sprint 1.</p>
      </main>
    </>
  );
}