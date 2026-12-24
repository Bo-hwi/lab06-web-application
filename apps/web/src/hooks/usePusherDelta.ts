import { startTransition, useEffect } from 'react';
import type { Dispatch } from 'react';
import Pusher from 'pusher-js';
import type { PusherClientConfig } from '../lib/env';
import type { FeedAction } from '../state/feedReducer';
import { PostSchema } from '../types/post';

export const POSTS_CHANNEL = 'posts';
export const POST_CREATED_EVENT = 'post-created';

/**
 * Subscribes once to new-post events and merges each one into the feed (no full refetch).
 * Depends only on stable values: dispatch never changes, and key/cluster are strings.
 * Listing feed state here would reconnect the socket on every new post.
 */
export function usePusherDelta(dispatch: Dispatch<FeedAction>, config: PusherClientConfig | null): void {
  const key = config?.key ?? null;
  const cluster = config?.cluster ?? null;

  useEffect(() => {
    if (!key || !cluster) return;

    const pusher = new Pusher(key, { cluster });
    const channel = pusher.subscribe(POSTS_CHANNEL);

    channel.bind(POST_CREATED_EVENT, (payload: unknown) => {
      // Realtime payloads are untrusted input: validate before they reach state.
      const parsed = PostSchema.safeParse(payload);
      if (!parsed.success) return;
      // A burst of posts must not delay typing or clicks (INP): React may interrupt a transition for urgent input.
      const post = parsed.data;
      startTransition(() => dispatch({ type: 'POST_RECEIVED', post }));
    });

    return () => {
      channel.unbind_all();
      pusher.unsubscribe(POSTS_CHANNEL);
      pusher.disconnect();
    };
  }, [dispatch, key, cluster]);
}
