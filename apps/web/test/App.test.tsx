import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { SessionProvider } from '../src/state/session';
import { createFakeAuthClient, jsonResponse, makePost } from './fixtures';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('App', () => {
  it('shows posts that arrive after the first render (slide 23 useState(initialPosts) regression)', async () => {
    const posts = [makePost({ caption: 'First evidence' }), makePost({ caption: 'Second evidence' })];
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(posts)));
    const { client } = createFakeAuthClient();

    render(<SessionProvider authClient={client}><App /></SessionProvider>);

    expect(screen.getByText('Loading evidence…')).toBeTruthy();
    expect(await screen.findByRole('img', { name: 'First evidence' })).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });

  it('shows an error when the API fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ error: 'Internal server error' }, 500)));
    const { client } = createFakeAuthClient();

    render(<SessionProvider authClient={client}><App /></SessionProvider>);

    expect((await screen.findByRole('alert')).textContent).toContain('Internal server error');
  });

  it('subscribes to auth once, however many keys are typed (slide 4 auth storm)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse([])));
    const user = userEvent.setup();
    const fake = createFakeAuthClient();

    render(<SessionProvider authClient={fake.client}><App /></SessionProvider>);
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await user.type(screen.getByLabelText('Display name (optional)'), 'Himass fan');

    expect(fake.subscribe).toHaveBeenCalledTimes(1);
    expect(fake.activeListeners()).toBe(1);
  });

  it('unsubscribes from auth on unmount', () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse([])));
    const fake = createFakeAuthClient();

    const { unmount } = render(<SessionProvider authClient={fake.client}><App /></SessionProvider>);
    unmount();

    expect(fake.activeListeners()).toBe(0);
  });
});
