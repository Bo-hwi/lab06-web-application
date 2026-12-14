import type { Post } from '../types/post';

export interface FeedState {
  status: 'loading' | 'ready' | 'error';
  posts: Post[];
  error: string | null;
}

export type FeedAction =
  | { type: 'FEED_LOADED'; posts: Post[] }
  | { type: 'FEED_FAILED'; error: string }
  | { type: 'POST_RECEIVED'; post: Post };

export const initialFeedState: FeedState = { status: 'loading', posts: [], error: null };

export function feedReducer(state: FeedState, action: FeedAction): FeedState {
  switch (action.type) {
    case 'FEED_LOADED':
      return { status: 'ready', posts: action.posts, error: null };
    case 'FEED_FAILED':
      return { ...state, status: 'error', error: action.error };
    case 'POST_RECEIVED':
      // Delta merge: prepend the new post, ignore a duplicate delivery of the same _id.
      // The check runs on `state` inside the reducer, so two events in one batch cannot both win.
      if (state.posts.some((post) => post._id === action.post._id)) return state;
      return { ...state, posts: [action.post, ...state.posts] };
  }
}