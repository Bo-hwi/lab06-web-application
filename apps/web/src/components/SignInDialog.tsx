import { useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { AuthClient } from '../lib/authClient';
import { LoginSchema, RegisterSchema } from '../types/auth';

type Mode = 'signIn' | 'register';
type Field = 'email' | 'password' | 'displayName';
type FieldErrors = Partial<Record<Field, string>>;

export interface SignInDialogProps {
  authClient: AuthClient;
}

export function SignInDialog({ authClient }: SignInDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const emailId = useId();
  const passwordId = useId();
  const nameId = useId();
  const formErrorId = useId();

  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function open() {
    const dialog = dialogRef.current;
    if (!dialog) return;
    setFieldErrors({});
    setFormError(null);
    // jsdom has no showModal(); real browsers always do.
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  function close() {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  function showErrors(issues: readonly { path: readonly PropertyKey[]; message: string }[]) {
    const errors: FieldErrors = {};
    for (const issue of issues) {
      const field = issue.path[0];
      if ((field === 'email' || field === 'password' || field === 'displayName') && !errors[field]) {
        errors[field] = issue.message;
      }
    }
    setFieldErrors(errors);
  }

  async function run(action: () => Promise<void>) {
    setFieldErrors({});
    setPending(true);
    try {
      await action();
      setPassword('');
      close();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setPending(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (mode === 'register') {
      const parsed = RegisterSchema.safeParse({ email, password, displayName });
      if (!parsed.success) return showErrors(parsed.error.issues);
      return run(() => authClient.register(parsed.data));
    }

    const parsed = LoginSchema.safeParse({ email, password });
    if (!parsed.success) return showErrors(parsed.error.issues);
    return run(() => authClient.signIn(parsed.data));
  }

  if (!authClient.enabled) {
    return (
      <button type="button" disabled>
        Sign-in not configured
      </button>
    );
  }

  const errorId = (field: Field) => `${titleId}-${field}-error`;
  const describedBy = (field: Field) => (fieldErrors[field] ? errorId(field) : undefined);

  return (
    <>
      <button type="button" onClick={open}>
        Sign in
      </button>
      <dialog ref={dialogRef} aria-labelledby={titleId} className="sign-in-dialog">
        <form noValidate onSubmit={(event) => void handleSubmit(event)} aria-describedby={formError ? formErrorId : undefined}>
          <h2 id={titleId}>{mode === 'signIn' ? 'Sign in to post evidence' : 'Create an account'}</h2>

          {mode === 'register' && (
            <>
              <label htmlFor={nameId}>Display name</label>
              <input
                id={nameId}
                name="displayName"
                autoComplete="nickname"
                value={displayName}
                aria-invalid={fieldErrors.displayName ? true : undefined}
                aria-describedby={describedBy('displayName')}
                onChange={(event) => setDisplayName(event.target.value)}
              />
              {fieldErrors.displayName && (
                <p id={errorId('displayName')} role="alert">
                  {fieldErrors.displayName}
                </p>
              )}
            </>
          )}

          <label htmlFor={emailId}>Email</label>
          <input
            id={emailId}
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            aria-invalid={fieldErrors.email ? true : undefined}
            aria-describedby={describedBy('email')}
            onChange={(event) => setEmail(event.target.value)}
          />
          {fieldErrors.email && (
            <p id={errorId('email')} role="alert">
              {fieldErrors.email}
            </p>
          )}

          <label htmlFor={passwordId}>Password</label>
          <input
            id={passwordId}
            name="password"
            type="password"
            autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
            value={password}
            aria-invalid={fieldErrors.password ? true : undefined}
            aria-describedby={describedBy('password')}
            onChange={(event) => setPassword(event.target.value)}
          />
          {fieldErrors.password && (
            <p id={errorId('password')} role="alert">
              {fieldErrors.password}
            </p>
          )}

          {formError && (
            <p id={formErrorId} role="alert">
              {formError}
            </p>
          )}

          <div className="sign-in-dialog__actions">
            <button type="button" onClick={() => setMode(mode === 'signIn' ? 'register' : 'signIn')}>
              {mode === 'signIn' ? 'Need an account? Register' : 'Have an account? Sign in'}
            </button>
            <button type="button" onClick={close}>
              Cancel
            </button>
            <button type="submit" disabled={pending}>
              {pending ? 'Please wait...' : mode === 'signIn' ? 'Continue' : 'Register'}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}