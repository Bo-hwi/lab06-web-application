import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { SessionProvider } from '../src/state/session';
import { createFakeAuthClient, jsonResponse, makePost } from './fixtures';

const fake = vi.hoisted(() => {
  class FakeChannel {
    handlers = new Map<string, (payload: unknown) => void>();
    bind = vi.fn((event: string, callback: (payload: unknown) => void) => {
      this.handlers.set(event, callback);
    });
    unbind_all = vi.fn(() => {
      this.handlers.clear();
    });
    emit(event: string, payload: unknown) {
      this.handlers.get(event)?.(payload);
    }
  }

  class FakePusher {
    static instances: FakePusher[] = [];
    channel = new FakeChannel();
    subscribe = vi.fn(() => this.channel);
    unsubscribe = vi.fn();
    disconnect = vi.fn();
    constructor(
      readonly key: string,
      readonly options: unknown,
    ) {
      FakePusher.instances.push(this);
    }
  }

  return { FakePusher };
});

vi.mock('pusher-js', () => ({ default: fake.FakePusher }));

const REALTIME = { key: 'test-key', cluster: 'ap1' };

function latestPusher() {
  const instance = fake.FakePusher.instances.at(-1);
  if (!instance) throw new Error('Pusher was never constructed');
  return instance;
}

async function renderFeed(options: { signedIn?: boolean } = {}) {
  vi.stubGlobal('fetch', vi.fn(async () => jsonResponse([])));
  const auth = createFakeAuthClient(options.signedIn ? { uid: 'uid-alice', displayName: 'Alice' } : null);
  const view = render(<SessionProvider authClient={auth.client} realtime={REALTIME}><App /></SessionProvider>);
  await screen.findByText('No evidence posts yet.');
  return view;
}

beforeEach(() => {
  fake.FakePusher.instances = [];
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('usePusherDelta', () => {
  it('subscribes to the posts channel once with the configured key and cluster', async () => {
    await renderFeed();

    expect(fake.FakePusher.instances).toHaveLength(1);
    const pusher = latestPusher();
    expect(pusher.key).toBe('test-key');
    expect(pusher.options).toEqual({ cluster: 'ap1' });
    expect(pusher.subscribe).toHaveBeenCalledWith('posts');
    expect(pusher.channel.bind).toHaveBeenCalledWith('post-created', expect.any(Function));
  });

  it('prepends a received post without refetching the feed', async () => {
    await renderFeed();
    const fetchCallsBefore = vi.mocked(fetch).mock.calls.length;

    act(() => latestPusher().channel.emit('post-created', makePost({ caption: 'Live evidence' })));

    expect(await screen.findByRole('img', { name: 'Live evidence' })).toBeTruthy();
    expect(vi.mocked(fetch).mock.calls.length).toBe(fetchCallsBefore);
  });

  it('shows a post once when the same _id arrives twice', async () => {
    await renderFeed();
    const post = makePost({ caption: 'Duplicate delivery' });

    act(() => {
      latestPusher().channel.emit('post-created', post);
      latestPusher().channel.emit('post-created', { ...post });
    });

    expect(await screen.findAllByRole('article')).toHaveLength(1);
  });

  it('ignores payloads that fail schema validation', async () => {
    await renderFeed();

    act(() => {
      latestPusher().channel.emit('post-created', { _id: 'x', caption: 42 });
      latestPusher().channel.emit('post-created', null);
    });

    expect(screen.getByText('No evidence posts yet.')).toBeTruthy();
  });

  it('does not reconnect when posts arrive or the user types', async () => {
    const user = userEvent.setup();
    await renderFeed({ signedIn: true });

    act(() => {
      latestPusher().channel.emit('post-created', makePost());
      latestPusher().channel.emit('post-created', makePost());
      latestPusher().channel.emit('post-created', makePost());
    });
    await user.type(screen.getByLabelText('Caption'), 'typing should not reconnect');

    expect(await screen.findAllByRole('article')).toHaveLength(3);
    expect(fake.FakePusher.instances).toHaveLength(1);
  });

  it('tears down listeners, the subscription and the socket on unmount', async () => {
    const view = await renderFeed();
    const pusher = latestPusher();

    view.unmount();

    expect(pusher.channel.unbind_all).toHaveBeenCalledTimes(1);
    expect(pusher.unsubscribe).toHaveBeenCalledWith('posts');
    expect(pusher.disconnect).toHaveBeenCalledTimes(1);
  });

  it('does not connect when realtime is not configured', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse([])));
    const auth = createFakeAuthClient();
    render(<SessionProvider authClient={auth.client} realtime={null}><App /></SessionProvider>);
    await screen.findByText('No evidence posts yet.');

    expect(fake.FakePusher.instances).toHaveLength(0);
  });
});
