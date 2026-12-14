import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { createFakeAuthClient } from './support/fakeAuth';

afterEach(cleanup);

describe('useAuth (Ex 0.1 keystroke auth storm)', () => {
  it('subscribes exactly once while the user types 10 characters', async () => {
    const user = userEvent.setup();
    const fake = createFakeAuthClient();

    render(<App authClient={fake.client} />);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await user.type(screen.getByLabelText('Email'), 'mod@uit.vn');

    expect(screen.getByLabelText<HTMLInputElement>('Email').value).toHaveLength(10);
    expect(fake.subscribe).toHaveBeenCalledTimes(1);
    expect(fake.activeListeners()).toBe(1);
  });

  it('unsubscribes on unmount', () => {
    const fake = createFakeAuthClient();
    const { unmount } = render(<App authClient={fake.client} />);
    unmount();
    expect(fake.activeListeners()).toBe(0);
  });

  it('reflects auth changes without re-subscribing', () => {
    const fake = createFakeAuthClient();
    render(<App authClient={fake.client} />);

    act(() => fake.emit({ uid: 'u1', displayName: 'Moderator' }));

    expect(screen.getByText('Signed in as Moderator')).toBeTruthy();
    expect(fake.subscribe).toHaveBeenCalledTimes(1);
  });
});