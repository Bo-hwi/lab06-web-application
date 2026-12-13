import { useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { AuthClient } from '../lib/authClient';

export interface SignInDialogProps {
  authClient: AuthClient;
}

export function SignInDialog({ authClient }: SignInDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const nameId = useId();
  const [displayName, setDisplayName] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function open() {
    const dialog = dialogRef.current;
    if (!dialog) return;
    setError(null);
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  function close() {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      await authClient.signIn(displayName);
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setPending(false);
    }
  }

  if (!authClient.enabled) {
    return (
      <button type="button" disabled>
        Sign-in not configured
      </button>
    );
  }

  return (
    <>
      <button type="button" onClick={open}>
        Sign in
      </button>
      <dialog ref={dialogRef} aria-labelledby={titleId} className="sign-in-dialog">
        <form onSubmit={(event) => void handleSubmit(event)}>
          <h2 id={titleId}>Sign in to post evidence</h2>
          <label htmlFor={nameId}>Display name (optional)</label>
          <input
            id={nameId}
            name="displayName"
            autoComplete="nickname"
            maxLength={100}
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
          />
          {error && <p role="alert">{error}</p>}
          <div className="sign-in-dialog__actions">
            <button type="button" onClick={close}>
              Cancel
            </button>
            <button type="submit" disabled={pending}>
              {pending ? 'Signing in…' : 'Continue with Google'}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
