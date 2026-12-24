import type { Post } from '../types/post';

/**
 * A post shown immediately while its image uploads and the API saves it.
 * sending: in flight. queued: saved offline, sent automatically when the browser is back online.
 * failed: the server refused it; the card stays with Retry and Discard instead of silently disappearing.
 */
export interface PendingPost {
  clientRequestId: string;
  username: string;
  caption: string;
  previewUrl: string | null;
  status: 'sending' | 'queued' | 'failed';
  error?: string;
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
  | { type: 'OPTIMISTIC_QUEUED'; clientRequestId: string }
  | { type: 'OPTIMISTIC_RETRYING'; clientRequestId: string }
  | { type: 'OPTIMISTIC_FAILED'; clientRequestId: string; error: string }
  | { type: 'OPTIMISTIC_DISCARDED'; clientRequestId: string };

export const initialFeedState: FeedState = { status: 'loading', posts: [], pending: [], error: null };

function withoutPending(state: FeedState, clientRequestId: string): PendingPost[] {
  return state.pending.filter((item) => item.clientRequestId !== clientRequestId);
}

function updatePending(state: FeedState, clientRequestId: string, patch: Partial<PendingPost>): FeedState {
  return {
    ...state,
    pending: state.pending.map((item) => {
      if (item.clientRequestId !== clientRequestId) return item;
      const next: PendingPost = { ...item, ...patch };
      // exactOptionalPropertyTypes: drop a stale error instead of setting it to undefined.
      if (patch.status !== 'failed') delete next.error;
      return next;
    }),
  };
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
    case 'OPTIMISTIC_QUEUED':
      return updatePending(state, action.clientRequestId, { status: 'queued' });
    case 'OPTIMISTIC_RETRYING':
      return updatePending(state, action.clientRequestId, { status: 'sending' });
    case 'OPTIMISTIC_FAILED':
      return updatePending(state, action.clientRequestId, { status: 'failed', error: action.error });
    case 'OPTIMISTIC_DISCARDED':
      return { ...state, pending: withoutPending(state, action.clientRequestId) };
  }
}
