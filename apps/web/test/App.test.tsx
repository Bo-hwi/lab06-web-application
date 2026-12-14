import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { POST_INSERTED_EVENT } from '../src/hooks/usePusherDelta';
import { createFakeAuthClient } from './support/fakeAuth';
import { FakePusher } from './support/fakePusher';
import { jsonResponse, makePost } from './support/posts';

vi.mock('pusher-js', async () => ({ default: (await import('./support/fakePusher')).FakePusher }));

beforeEach(() => {
  FakePusher.instances = [];
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('App (Sprint 1 social evidence feed)', () => {
  it('renders the stories strip, upload form shell and the loaded posts', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse([makePost({ caption: 'SAMPLE loaded' })])));
    render(<App authClient={createFakeAuthClient().client} />);

    expect(screen.getByRole('heading', { name: 'Case timeline' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Submit evidence' })).toBeTruthy();
    expect(await screen.findByRole('img', { name: 'SAMPLE loaded' })).toBeTruthy();
  });

  it('shows an error alert when the API fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ error: 'Internal server error' }, 500)));
    render(<App authClient={createFakeAuthClient().client} />);
    expect((await screen.findByRole('alert')).textContent).toBe('Could not load the feed: Could not load the feed (HTTP 500)');
  });

  it('prepends a realtime post without refetching and tears the socket down on unmount', async () => {
    const fetchMock = vi.fn(async () => jsonResponse([makePost({ caption: 'SAMPLE old' })]));
    vi.stubGlobal('fetch', fetchMock);
    const { unmount } = render(<App authClient={createFakeAuthClient().client} realtime={{ key: 'k', cluster: 'ap1' }} />);
    await screen.findByRole('img', { name: 'SAMPLE old' });

    act(() => FakePusher.latest().channel.emit(POST_INSERTED_EVENT, makePost({ caption: 'SAMPLE live' })));

    const images = screen.getAllByRole('img');
    expect(images.map((img) => img.getAttribute('alt'))).toEqual(['SAMPLE live', 'SAMPLE old']);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    unmount();
    expect(FakePusher.latest().disconnect).toHaveBeenCalledTimes(1);
  });
});