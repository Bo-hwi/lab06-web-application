import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFeed } from '../src/hooks/useFeed';
import { POSTS_CHANNEL, POST_INSERTED_EVENT, usePusherDelta } from '../src/hooks/usePusherDelta';
import { FakePusher } from './support/fakePusher';
import { jsonResponse, makePost } from './support/posts';

vi.mock('pusher-js', async () => ({ default: (await import('./support/fakePusher')).FakePusher }));

const REALTIME = { key: 'test-key', cluster: 'ap1' };

function useLiveFeed() {
  const [feed, dispatch] = useFeed();
  usePusherDelta(dispatch, REALTIME);
  return feed;
}

async function renderLiveFeed(initial = [makePost()]) {
  const fetchMock = vi.fn(async () => jsonResponse(initial));
  vi.stubGlobal('fetch', fetchMock);
  const view = renderHook(() => useLiveFeed());
  await waitFor(() => expect(view.result.current.status).toBe('ready'));
  return { ...view, fetchMock, pusher: FakePusher.latest() };
}

beforeEach(() => {
  FakePusher.instances = [];
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('usePusherDelta + useFeed', () => {
  it('subscribes once to the posts channel with the configured key and cluster', async () => {
    const { pusher } = await renderLiveFeed();
    expect(FakePusher.instances).toHaveLength(1);
    expect(pusher.key).toBe('test-key');
    expect(pusher.options).toEqual({ cluster: 'ap1' });
    expect(pusher.subscribe).toHaveBeenCalledWith(POSTS_CHANNEL);
    expect(pusher.channel.bind).toHaveBeenCalledWith(POST_INSERTED_EVENT, expect.any(Function));
  });

  it('prepends a delta event without refetching /api/v2/posts', async () => {
    const { result, fetchMock, pusher } = await renderLiveFeed();
    const fresh = makePost({ caption: 'SAMPLE live evidence' });

    act(() => pusher.channel.emit(POST_INSERTED_EVENT, fresh));

    expect(result.current.posts[0]?._id).toBe(fresh._id);
    expect(result.current.posts).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('ignores a second event with the same _id', async () => {
    const { result, pusher } = await renderLiveFeed([]);
    const post = makePost();

    act(() => {
      pusher.channel.emit(POST_INSERTED_EVENT, post);
      pusher.channel.emit(POST_INSERTED_EVENT, { ...post });
    });

    expect(result.current.posts).toHaveLength(1);
  });

  it('drops a payload that fails the Zod schema', async () => {
    const { result, pusher } = await renderLiveFeed([]);

    act(() => {
      pusher.channel.emit(POST_INSERTED_EVENT, { _id: 'x', caption: 'missing fields' });
      pusher.channel.emit(POST_INSERTED_EVENT, makePost({ mediaUrl: 'not-a-url' }));
    });

    expect(result.current.posts).toEqual([]);
  });

  it('tears down listeners, channel and socket on unmount', async () => {
    const { unmount, pusher } = await renderLiveFeed();
    unmount();
    expect(pusher.channel.unbind_all).toHaveBeenCalledTimes(1);
    expect(pusher.unsubscribe).toHaveBeenCalledWith(POSTS_CHANNEL);
    expect(pusher.disconnect).toHaveBeenCalledTimes(1);
  });

  it('does not connect when Pusher is not configured', () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse([])));
    renderHook(() => usePusherDelta(() => {}, null));
    expect(FakePusher.instances).toHaveLength(0);
  });
});

describe('useFeed errors', () => {
  it('reports a non-OK response instead of parsing it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ error: 'Internal server error' }, 500)));
    const { result } = renderHook(() => useFeed());
    await waitFor(() => expect(result.current[0].status).toBe('error'));
    expect(result.current[0].error).toBe('Could not load the feed (HTTP 500)');
  });

  it('rejects a body that does not match the schema', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse([{ _id: 'only-id' }])));
    const { result } = renderHook(() => useFeed());
    await waitFor(() => expect(result.current[0].status).toBe('error'));
    expect(result.current[0].error).toBe('The feed response did not match the post schema');
  });
});