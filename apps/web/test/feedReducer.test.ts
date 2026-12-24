import { describe, expect, it } from 'vitest';
import { feedReducer, initialFeedState } from '../src/state/feedReducer';
import type { FeedState, PendingPost } from '../src/state/feedReducer';
import { makePost } from './fixtures';

const pending: PendingPost = {
  clientRequestId: 'req-1',
  username: 'Alice',
  caption: 'SAMPLE pending',
  previewUrl: null,
  status: 'sending',
};

function readyState(overrides: Partial<FeedState> = {}): FeedState {
  return { ...initialFeedState, status: 'ready', ...overrides };
}

describe('feedReducer optimistic flow', () => {
  it('adds a pending post', () => {
    const next = feedReducer(readyState(), { type: 'OPTIMISTIC_ADDED', pending });
    expect(next.pending).toEqual([pending]);
  });

  it('replaces the pending post with the saved post on confirm', () => {
    const saved = makePost({ clientRequestId: 'req-1' });
    const next = feedReducer(readyState({ pending: [pending] }), {
      type: 'OPTIMISTIC_CONFIRMED',
      clientRequestId: 'req-1',
      post: saved,
    });
    expect(next.pending).toEqual([]);
    expect(next.posts).toEqual([saved]);
  });

  it('does not duplicate a post that is already in the feed', () => {
    const saved = makePost({ clientRequestId: 'req-1' });
    const next = feedReducer(readyState({ pending: [pending], posts: [saved] }), {
      type: 'OPTIMISTIC_CONFIRMED',
      clientRequestId: 'req-1',
      post: saved,
    });
    expect(next.posts).toHaveLength(1);
  });

  it('keeps a failed post visible with its error instead of silently removing it', () => {
    const next = feedReducer(readyState({ pending: [pending] }), {
      type: 'OPTIMISTIC_FAILED',
      clientRequestId: 'req-1',
      error: 'Invalid or expired token',
    });
    expect(next.pending).toEqual([{ ...pending, status: 'failed', error: 'Invalid or expired token' }]);
    expect(next.posts).toEqual([]);
  });

  it('marks a post as queued, back to sending on retry, and removes it on discard', () => {
    const queued = feedReducer(readyState({ pending: [pending] }), { type: 'OPTIMISTIC_QUEUED', clientRequestId: 'req-1' });
    expect(queued.pending[0]?.status).toBe('queued');

    const retrying = feedReducer(queued, { type: 'OPTIMISTIC_RETRYING', clientRequestId: 'req-1' });
    expect(retrying.pending[0]?.status).toBe('sending');
    expect(retrying.pending[0]).not.toHaveProperty('error');

    const discarded = feedReducer(retrying, { type: 'OPTIMISTIC_DISCARDED', clientRequestId: 'req-1' });
    expect(discarded.pending).toEqual([]);
  });

  it('keeps pending posts when the feed finishes loading', () => {
    const loaded = [makePost()];
    const next = feedReducer({ ...initialFeedState, pending: [pending] }, { type: 'FEED_LOADED', posts: loaded });
    expect(next.pending).toEqual([pending]);
    expect(next.posts).toEqual(loaded);
  });

  it('a realtime post replaces our own pending card by clientRequestId', () => {
    const saved = makePost({ clientRequestId: 'req-1' });
    const next = feedReducer(readyState({ pending: [pending] }), { type: 'POST_RECEIVED', post: saved });
    expect(next.pending).toEqual([]);
    expect(next.posts).toEqual([saved]);
  });

  it('realtime first, HTTP confirm second: the post appears exactly once', () => {
    const saved = makePost({ clientRequestId: 'req-1' });
    const afterRealtime = feedReducer(readyState({ pending: [pending] }), { type: 'POST_RECEIVED', post: saved });
    const afterConfirm = feedReducer(afterRealtime, {
      type: 'OPTIMISTIC_CONFIRMED',
      clientRequestId: 'req-1',
      post: saved,
    });
    expect(afterConfirm.posts).toHaveLength(1);
    expect(afterConfirm.pending).toEqual([]);
  });

  it('HTTP confirm first, realtime second: the post appears exactly once', () => {
    const saved = makePost({ clientRequestId: 'req-1' });
    const afterConfirm = feedReducer(readyState({ pending: [pending] }), {
      type: 'OPTIMISTIC_CONFIRMED',
      clientRequestId: 'req-1',
      post: saved,
    });
    const afterRealtime = feedReducer(afterConfirm, { type: 'POST_RECEIVED', post: saved });
    expect(afterRealtime.posts).toHaveLength(1);
  });
});
