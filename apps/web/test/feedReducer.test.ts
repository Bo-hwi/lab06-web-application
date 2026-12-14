import { describe, expect, it } from 'vitest';
import { feedReducer, initialFeedState } from '../src/state/feedReducer';
import { makePost } from './support/posts';

describe('feedReducer', () => {
  it('replaces posts on FEED_LOADED', () => {
    const posts = [makePost(), makePost()];
    expect(feedReducer(initialFeedState, { type: 'FEED_LOADED', posts })).toEqual({
      status: 'ready',
      posts,
      error: null,
    });
  });

  it('prepends a received post', () => {
    const old = makePost();
    const fresh = makePost();
    const state = feedReducer({ ...initialFeedState, status: 'ready', posts: [old] }, { type: 'POST_RECEIVED', post: fresh });
    expect(state.posts.map((p) => p._id)).toEqual([fresh._id, old._id]);
  });

  it('keeps one card when the same _id arrives twice', () => {
    const post = makePost();
    const once = feedReducer({ ...initialFeedState, status: 'ready' }, { type: 'POST_RECEIVED', post });
    const twice = feedReducer(once, { type: 'POST_RECEIVED', post: { ...post } });
    expect(twice.posts).toHaveLength(1);
    expect(twice).toBe(once);
  });

  it('dedupes a realtime post that is already in the loaded feed', () => {
    const post = makePost();
    const loaded = feedReducer(initialFeedState, { type: 'FEED_LOADED', posts: [post] });
    expect(feedReducer(loaded, { type: 'POST_RECEIVED', post }).posts).toHaveLength(1);
  });

  it('records a load failure', () => {
    expect(feedReducer(initialFeedState, { type: 'FEED_FAILED', error: 'boom' })).toMatchObject({
      status: 'error',
      error: 'boom',
    });
  });
});