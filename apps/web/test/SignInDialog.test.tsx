import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SignInDialog } from '../src/components/SignInDialog';
import { disabledAuthClient } from '../src/lib/authClient';
import { createFakeAuthClient } from './support/fakeAuth';

afterEach(cleanup);

async function openDialog() {
  const user = userEvent.setup();
  const fake = createFakeAuthClient();
  const view = render(<SignInDialog authClient={fake.client} />);
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  return { user, fake, view };
}

describe('SignInDialog', () => {
  it('is a native <dialog> labelled by its heading', async () => {
    const { view } = await openDialog();
    const dialog = view.container.querySelector('dialog');
    expect(dialog).not.toBeNull();
    expect(dialog?.hasAttribute('open')).toBe(true);
    const heading = screen.getByRole('heading', { name: 'Sign in to post evidence' });
    expect(dialog?.getAttribute('aria-labelledby')).toBe(heading.id);
  });

  it('links every input to a <label> through useId', async () => {
    await openDialog();
    const email = screen.getByLabelText('Email');
    const password = screen.getByLabelText('Password');
    expect(email.id).not.toBe('');
    expect(email.id).not.toBe(password.id);
    expect(document.querySelector('center')).toBeNull();
  });

  it('shows Zod errors in role="alert" linked with aria-describedby and does not call auth', async () => {
    const { user, fake } = await openDialog();
    await user.type(screen.getByLabelText('Email'), 'not-an-email');
    await user.type(screen.getByLabelText('Password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    const email = screen.getByLabelText('Email');
    const alerts = screen.getAllByRole('alert');
    expect(alerts.map((a) => a.textContent)).toEqual([
      'Enter a valid email address',
      'Password must be at least 8 characters',
    ]);
    expect(email.getAttribute('aria-invalid')).toBe('true');
    expect(email.getAttribute('aria-describedby')).toBe(alerts[0]?.id);
    expect(fake.client.signIn).not.toHaveBeenCalled();
  });

  it('submits valid credentials with the Enter key through form onSubmit', async () => {
    const { user, fake } = await openDialog();
    await user.type(screen.getByLabelText('Email'), 'mod@example.com');
    await user.type(screen.getByLabelText('Password'), 'longenough{Enter}');

    expect(fake.client.signIn).toHaveBeenCalledWith({ email: 'mod@example.com', password: 'longenough' });
  });

  it('validates the display name in register mode', async () => {
    const { user, fake } = await openDialog();
    await user.click(screen.getByRole('button', { name: 'Need an account? Register' }));
    await user.type(screen.getByLabelText('Display name'), 'A');
    await user.type(screen.getByLabelText('Email'), 'mod@example.com');
    await user.type(screen.getByLabelText('Password'), 'longenough');
    await user.click(screen.getByRole('button', { name: 'Register' }));

    expect(screen.getByRole('alert').textContent).toBe('Display name must be at least 2 characters');
    expect(fake.client.register).not.toHaveBeenCalled();
  });

  it('shows the auth error from the server', async () => {
    const { user, fake } = await openDialog();
    vi.mocked(fake.client.signIn).mockRejectedValueOnce(new Error('auth/invalid-credential'));
    await user.type(screen.getByLabelText('Email'), 'mod@example.com');
    await user.type(screen.getByLabelText('Password'), 'longenough');
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect((await screen.findByRole('alert')).textContent).toBe('auth/invalid-credential');
  });

  it('renders a disabled button when Firebase is not configured', () => {
    render(<SignInDialog authClient={disabledAuthClient} />);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Sign-in not configured' }).disabled).toBe(true);
  });
});