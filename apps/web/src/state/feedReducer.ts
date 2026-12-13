import type { Post } from '../types/post';

/** A post shown immediately while its image uploads and the API saves it. */
export interface PendingPost {
  clientRequestId: string;
  username: string;
  caption: string;
  previewUrl: string | null;
}

export interface FeedState {
  status: 'loading' | 'ready' | 'error';
  posts: Post[];
  pending: PendingPost[];
  error: string | null;
}

export type FeedAction =
  | { type: 'FEED_LOADED'; posts: Post[] }
  | { type: 'FEED_FAILED'; error: string }
  | { type: 'POST_UPDATED'; post: Post }
  | { type: 'POST_RECEIVED'; post: Post }
  | { type: 'OPTIMISTIC_ADDED'; pending: PendingPost }
  | { type: 'OPTIMISTIC_CONFIRMED'; clientRequestId: string; post: Post }
  | { type: 'OPTIMISTIC_FAILED'; clientRequestId: string };

export const initialFeedState: FeedState = { status: 'loading', posts: [], pending: [], error: null };

function withoutPending(state: FeedState, clientRequestId: string): PendingPost[] {
  return state.pending.filter((item) => item.clientRequestId !== clientRequestId);
}

export function feedReducer(state: FeedState, action: FeedAction): FeedState {
  switch (action.type) {
    case 'FEED_LOADED':
      return { ...state, status: 'ready', posts: action.posts, error: null };
    case 'FEED_FAILED':
      return { ...state, status: 'error', error: action.error };
    case 'POST_UPDATED':
      return {
        ...state,
        posts: state.posts.map((post) => (post._id === action.post._id ? action.post : post)),
      };
    case 'POST_RECEIVED': {
      // Realtime delta: ignore duplicates by _id, and replace our own pending card by clientRequestId.
      if (state.posts.some((post) => post._id === action.post._id)) {
        return { ...state, pending: withoutPending(state, action.post.clientRequestId) };
      }
      return {
        ...state,
        pending: withoutPending(state, action.post.clientRequestId),
        posts: [action.post, ...state.posts],
      };
    }
    case 'OPTIMISTIC_ADDED':
      return { ...state, pending: [action.pending, ...withoutPending(state, action.pending.clientRequestId)] };
    case 'OPTIMISTIC_CONFIRMED': {
      // The saved post may already be in the feed (e.g. delivered by realtime first): never add it twice.
      const alreadyShown = state.posts.some((post) => post._id === action.post._id);
      return {
        ...state,
        pending: withoutPending(state, action.clientRequestId),
        posts: alreadyShown ? state.posts : [action.post, ...state.posts],
      };
    }
    case 'OPTIMISTIC_FAILED':
      return { ...state, pending: withoutPending(state, action.clientRequestId) };
  }
}
