import type { Post } from '../types/post';

export interface FeedState {
  status: 'loading' | 'ready' | 'error';
  posts: Post[];
  error: string | null;
}

export type FeedAction =
  | { type: 'FEED_LOADED'; posts: Post[] }
  | { type: 'FEED_FAILED'; error: string }
  | { type: 'POST_UPDATED'; post: Post };

export const initialFeedState: FeedState = { status: 'loading', posts: [], error: null };

export function feedReducer(state: FeedState, action: FeedAction): FeedState {
  switch (action.type) {
    case 'FEED_LOADED':
      return { status: 'ready', posts: action.posts, error: null };
    case 'FEED_FAILED':
      return { ...state, status: 'error', error: action.error };
    case 'POST_UPDATED':
      return {
        ...state,
        posts: state.posts.map((post) => (post._id === action.post._id ? action.post : post)),
      };
  }
}
