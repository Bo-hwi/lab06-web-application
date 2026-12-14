import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, evidenceUrl } from './helpers.js';
import { connectDb, disconnectDb } from '../src/db.js';
import { PostModel } from '../src/models/Post.js';
import { FEED_LIMIT } from '../src/routes/posts.js';

function samplePost(n: number, createdAt: Date) {
  return {
    authorUid: n % 2 === 0 ? 'uid-alice' : 'uid-bob',
    username: n % 2 === 0 ? 'Alice' : 'Bob',
    caption: `SAMPLE evidence ${n}`,
    mediaUrl: `https://res.cloudinary.com/demo/image/upload/v1/evidence-feed/uid-alice/${n}.jpg`,
    createdAt,
    updatedAt: createdAt,
  };
}

describe('Mongoose 8 Post model and GET /api/v2/posts (in-memory MongoDB)', () => {
  let mongo: MongoMemoryServer;
  const app = createTestApp();

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await connectDb(mongo.getUri());
    await PostModel.syncIndexes();
  });

  afterEach(async () => {
    await PostModel.deleteMany({});
  });

  afterAll(async () => {
    await disconnectDb();
    await mongo.stop();
  });

  it('connects without legacy driver options', () => {
    expect(mongoose.connection.readyState).toBe(1);
  });

  it('adds createdAt and updatedAt through timestamps: true', async () => {
    const created = await PostModel.create({
      authorUid: 'uid-alice',
      username: 'Alice',
      caption: 'SAMPLE',
      mediaUrl: 'https://res.cloudinary.com/demo/image/upload/v1/evidence-feed/uid-alice/a.jpg',
    });
    expect(created.createdAt).toBeInstanceOf(Date);
    expect(created.updatedAt).toBeInstanceOf(Date);
  });

  it('declares the feed and per-author indexes', async () => {
    const indexes = await PostModel.listIndexes();
    const keys = indexes.map((index) => JSON.stringify(index.key));
    expect(keys).toContain(JSON.stringify({ createdAt: -1 }));
    expect(keys).toContain(JSON.stringify({ authorUid: 1, createdAt: -1 }));
  });

  it('rejects a post without required fields', async () => {
    await expect(PostModel.create({ caption: 'SAMPLE' })).rejects.toThrow(/authorUid|username|mediaUrl/);
  });

  it('returns posts newest first as plain DTOs', async () => {
    const base = Date.UTC(2026, 8, 23, 10, 0, 0);
    await PostModel.insertMany([
      samplePost(1, new Date(base)),
      samplePost(2, new Date(base + 2_000)),
      samplePost(3, new Date(base + 1_000)),
    ]);

    const res = await request(app).get('/api/v2/posts');

    expect(res.status).toBe(200);
    expect(res.body.map((p: { caption: string }) => p.caption)).toEqual([
      'SAMPLE evidence 2',
      'SAMPLE evidence 3',
      'SAMPLE evidence 1',
    ]);
    expect(Object.keys(res.body[0]).sort()).toEqual(['_id', 'authorUid', 'caption', 'createdAt', 'mediaUrl', 'username']);
    expect(res.body[0].createdAt).toBe(new Date(base + 2_000).toISOString());
  });

  it(`caps the feed at ${FEED_LIMIT} posts`, async () => {
    const base = Date.UTC(2026, 8, 23);
    await PostModel.insertMany(Array.from({ length: FEED_LIMIT + 5 }, (_, i) => samplePost(i, new Date(base + i * 1_000))));

    const res = await request(app).get('/api/v2/posts');

    expect(res.body).toHaveLength(FEED_LIMIT);
    expect(res.body[0].caption).toBe(`SAMPLE evidence ${FEED_LIMIT + 4}`);
  });

  it('uses the createdAt index for the feed query', async () => {
    const plan = await PostModel.find().sort({ createdAt: -1 }).limit(FEED_LIMIT).explain('queryPlanner');
    expect(JSON.stringify(plan)).toContain('createdAt_-1');
  });

  it('creates a post with author fields from the token, not from the body', async () => {
    const res = await request(app)
      .post('/api/v2/posts')
      .set('Authorization', 'Bearer token-alice')
      .send({ caption: '  SAMPLE new evidence  ', mediaUrl: evidenceUrl(), authorUid: 'spoofed', username: 'spoofed' });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ authorUid: 'uid-alice', username: 'Alice', caption: 'SAMPLE new evidence' });
    const saved = await PostModel.findById(res.body._id).lean();
    expect(saved?.authorUid).toBe('uid-alice');
    expect(saved?.mediaUrl).toBe(evidenceUrl());
  });

  it('falls back to the email when the token has no display name', async () => {
    const res = await request(app)
      .post('/api/v2/posts')
      .set('Authorization', 'Bearer token-bob')
      .send({ caption: 'SAMPLE', mediaUrl: evidenceUrl('uid-bob') });
    expect(res.status).toBe(201);
    expect(res.body.username).toBe('bob@example.com');
  });

  it('shows a created post first in the feed', async () => {
    await PostModel.create({ authorUid: 'uid-bob', username: 'Bob', caption: 'SAMPLE older', mediaUrl: evidenceUrl('uid-bob') });
    await request(app).post('/api/v2/posts').set('Authorization', 'Bearer token-alice').send({ caption: 'SAMPLE newest', mediaUrl: evidenceUrl() });

    const res = await request(app).get('/api/v2/posts');
    expect(res.body[0].caption).toBe('SAMPLE newest');
  });
});
