import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PostModel } from '../src/models/Post.js';
import { createTestApp, evidenceUrl, validPostBody } from './helpers.js';

describe('posts API with an in-memory MongoDB', () => {
  let mongo: MongoMemoryServer;
  const app = createTestApp();

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    await PostModel.syncIndexes();
  });

  afterEach(async () => {
    await PostModel.deleteMany({});
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });

  it('creates a post with author fields taken from the token, not the body', async () => {
    const res = await request(app)
      .post('/api/v2/posts')
      .set('Authorization', 'Bearer token-alice')
      .send(validPostBody({ authorUid: 'spoofed', username: 'spoofed' }));

    expect(res.status).toBe(201);
    expect(res.body.authorUid).toBe('uid-alice');
    expect(res.body.username).toBe('Alice');
    expect(res.body.verifiedBy).toEqual([]);
  });

  it('is idempotent: the same clientRequestId returns 200 with the original post', async () => {
    const body = validPostBody();
    const first = await request(app).post('/api/v2/posts').set('Authorization', 'Bearer token-alice').send(body);
    const second = await request(app).post('/api/v2/posts').set('Authorization', 'Bearer token-alice').send(body);

    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body._id).toBe(first.body._id);
    expect(await PostModel.countDocuments()).toBe(1);
  });

  it('rejects reuse of another user clientRequestId with 409', async () => {
    const body = validPostBody();
    await request(app).post('/api/v2/posts').set('Authorization', 'Bearer token-alice').send(body);
    const res = await request(app)
      .post('/api/v2/posts')
      .set('Authorization', 'Bearer token-bob')
      .send({ ...body, mediaUrl: evidenceUrl('uid-bob') });
    expect(res.status).toBe(409);
  });

  it('GET returns newest first', async () => {
    for (const caption of ['first', 'second', 'third']) {
      await request(app)
        .post('/api/v2/posts')
        .set('Authorization', 'Bearer token-alice')
        .send(validPostBody({ caption }));
    }

    const res = await request(app).get('/api/v2/posts');
    expect(res.status).toBe(200);
    expect(res.body.map((p: { caption: string }) => p.caption)).toEqual(['third', 'second', 'first']);
  });

  it('declares a descending createdAt index and a unique clientRequestId index', async () => {
    const indexes = await PostModel.collection.indexes();
    expect(indexes.some((i) => i.key['createdAt'] === -1)).toBe(true);
    expect(indexes.some((i) => i.key['clientRequestId'] === 1 && i.unique === true)).toBe(true);
  });

  it('verify toggles the caller uid in verifiedBy', async () => {
    const created = await request(app)
      .post('/api/v2/posts')
      .set('Authorization', 'Bearer token-alice')
      .send(validPostBody());
    const url = `/api/v2/posts/${created.body._id}/verify`;

    const on = await request(app).post(url).set('Authorization', 'Bearer token-bob');
    expect(on.body.verifiedBy).toEqual(['uid-bob']);

    const off = await request(app).post(url).set('Authorization', 'Bearer token-bob');
    expect(off.body.verifiedBy).toEqual([]);
  });

  it('broadcasts the saved post once on 201, and not again on an idempotent retry', async () => {
    const publishPost = vi.fn(async () => {});
    const realtimeApp = createTestApp(undefined, publishPost);
    const body = validPostBody();

    const first = await request(realtimeApp).post('/api/v2/posts').set('Authorization', 'Bearer token-alice').send(body);
    const retry = await request(realtimeApp).post('/api/v2/posts').set('Authorization', 'Bearer token-alice').send(body);

    expect(first.status).toBe(201);
    expect(retry.status).toBe(200);
    expect(publishPost).toHaveBeenCalledTimes(1);
    expect(publishPost).toHaveBeenCalledWith(first.body);
  });

  it('still returns 201 when the realtime broadcast fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const publishPost = vi.fn(async () => {
      throw new Error('pusher down');
    });
    const realtimeApp = createTestApp(undefined, publishPost);

    const res = await request(realtimeApp)
      .post('/api/v2/posts')
      .set('Authorization', 'Bearer token-alice')
      .send(validPostBody());

    expect(res.status).toBe(201);
    expect(await PostModel.countDocuments()).toBe(1);
    await vi.waitFor(() => expect(consoleError).toHaveBeenCalled());
    consoleError.mockRestore();
  });

  it('does not broadcast when validation fails', async () => {
    const publishPost = vi.fn(async () => {});
    const realtimeApp = createTestApp(undefined, publishPost);

    const res = await request(realtimeApp)
      .post('/api/v2/posts')
      .set('Authorization', 'Bearer token-alice')
      .send(validPostBody({ caption: '' }));

    expect(res.status).toBe(400);
    expect(publishPost).not.toHaveBeenCalled();
  });

  it('verify returns 404 for a missing post', async () => {
    const res = await request(app)
      .post('/api/v2/posts/0123456789abcdef01234567/verify')
      .set('Authorization', 'Bearer token-alice');
    expect(res.status).toBe(404);
  });
});
