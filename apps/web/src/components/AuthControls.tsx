import { useAuthClient, useSession } from '../state/session';
import { SignInDialog } from './SignInDialog';

export function AuthControls() {
  const authClient = useAuthClient();
  const { user } = useSession();
  if (!user) return <SignInDialog authClient={authClient} />;
  return (
    <>
      <span>Signed in as {user.displayName}</span>
      <button type="button" onClick={() => void authClient.signOut()}>
        Sign out
      </button>
    </>
  );
}
