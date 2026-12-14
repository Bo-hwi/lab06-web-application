import { useEffect, useReducer } from 'react';
import type { Dispatch } from 'react';
import { fetchPosts } from '../api/posts';
import { feedReducer, initialFeedState } from '../state/feedReducer';
import type { FeedAction, FeedState } from '../state/feedReducer';

/**
 * Fetches /api/v2/posts once on mount. Realtime events never trigger another fetch:
 * they are merged by the reducer (POST_RECEIVED), so the legacy full-feed refetch is gone.
 */
export function useFeed(): [FeedState, Dispatch<FeedAction>] {
  const [state, dispatch] = useReducer(feedReducer, initialFeedState);

  useEffect(() => {
    const controller = new AbortController();
    fetchPosts(controller.signal)
      .then((posts) => dispatch({ type: 'FEED_LOADED', posts }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        dispatch({ type: 'FEED_FAILED', error: err instanceof Error ? err.message : 'Could not load the feed' });
      });
    return () => controller.abort();
  }, []);

  return [state, dispatch];
}