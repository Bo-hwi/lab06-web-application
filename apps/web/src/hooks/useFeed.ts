import { useEffect, useReducer } from 'react';
import type { Dispatch } from 'react';
import { fetchPosts } from '../api/client';
import { feedReducer, initialFeedState } from '../state/feedReducer';
import type { FeedAction, FeedState } from '../state/feedReducer';

/**
 * Loads the feed once and keeps it in a reducer.
 * Unlike `useState(initialPosts)` (slide 23), posts that arrive after the first render are applied by FEED_LOADED.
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
