import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { TallyModel, VoteModel } from '../src/models/Tally.js';
import type { TallyDto } from '../src/models/Tally.js';
import { castVote } from '../src/tallies.js';
import { watchTallies } from '../src/tallyStream.js';
import { TEST_CLOUDINARY, createTestApp } from './helpers.js';

const SIGN = '/api/v2/petition/sign';
const REACT = '/api/v2/matchdays/md-10/reactions';

describe('petition and matchday reactions with an in-memory MongoDB replica set', () => {
  let mongo: MongoMemoryReplSet;
  const app = createTestApp();

  beforeAll(async () => {
    mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(mongo.getUri());
    await Promise.all([TallyModel.init(), VoteModel.init()]);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await Promise.all([TallyModel.deleteMany({}), VoteModel.deleteMany({})]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });

  it('starts at zero and is readable without signing in', async () => {
    const res = await request(app).get('/api/v2/petition');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ key: 'petition', count: 0 });
  });

  it('refuses a signature without a token', async () => {
    expect((await request(app).post(SIGN)).status).toBe(401);
    expect(await VoteModel.countDocuments()).toBe(0);
  });

  it('counts a user once: 201 first, then 200 with the same count', async () => {
    const first = await request(app).post(SIGN).set('Authorization', 'Bearer token-alice');
    const again = await request(app).post(SIGN).set('Authorization', 'Bearer token-alice');
    const other = await request(app).post(SIGN).set('Authorization', 'Bearer token-bob');

    expect([first.status, first.body.count, first.body.counted]).toEqual([201, 1, true]);
    expect([again.status, again.body.count, again.body.counted]).toEqual([200, 1, false]);
    expect([other.status, other.body.count]).toEqual([201, 2]);
  });

  it('loses no signature when 40 users sign at once, and counts a double click once', async () => {
    const parallel = createApp({
      verifyIdToken: async (token) => ({ uid: token }),
      cloudinary: TEST_CLOUDINARY,
      uploadAvatar: async () => '',
    });
    const tokens = Array.from({ length: 40 }, (_, i) => `user-${i}`);
    await Promise.all(
      [...tokens, ...tokens].map((token) => request(parallel).post(SIGN).set('Authorization', `Bearer ${token}`)),
    );
    expect((await request(parallel).get('/api/v2/petition')).body.count).toBe(40);
  });

  it('takes the vote back when the counter update fails, so the user can retry', async () => {
    vi.spyOn(TallyModel, 'findByIdAndUpdate').mockImplementationOnce(() => {
      throw new Error('write failed');
    });
    await expect(castVote('petition', 'uid-alice')).rejects.toThrow('write failed');
    expect(await castVote('petition', 'uid-alice')).toEqual({ key: 'petition', count: 1, counted: true });
  });

  it('counts reactions per match and kind, and rejects unknown ones', async () => {
    const post = (path: string, kind: string) =>
      request(app).post(path).set('Authorization', 'Bearer token-alice').send({ kind });

    expect((await post(REACT, 'proud')).status).toBe(201);
    expect((await post(REACT, 'gutted')).status).toBe(201);
    expect((await post(REACT, 'boring')).status).toBe(400);
    expect((await post('/api/v2/matchdays/nope/reactions', 'proud')).status).toBe(400);

    const res = await request(app).get(REACT);
    expect(res.body.map((tally: TallyDto) => tally.count)).toEqual([1, 1, 0, 0]);
    const otherMatch = await request(app).get('/api/v2/matchdays/md-09/reactions');
    expect(otherMatch.body.every((tally: TallyDto) => tally.count === 0)).toBe(true);
  });

  it('publishes each counter change through the change stream', async () => {
    const published: TallyDto[] = [];
    const stop = watchTallies(async (tally) => void published.push(tally));
    try {
      // The stream only reports writes made after it opened, so keep writing until the first one arrives.
      let user = 0;
      await vi.waitFor(
        async () => {
          user += 1;
          await castVote('petition', `uid-${user}`);
          expect(published.length).toBeGreaterThan(0);
        },
        { timeout: 10_000, interval: 100 },
      );
      const { count } = await castVote('petition', 'uid-last');
      await vi.waitFor(() => expect(published.at(-1)).toEqual({ key: 'petition', count }), { timeout: 10_000 });
    } finally {
      await stop();
    }
  });

  it('reopens the change stream after an error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const watch = vi.spyOn(TallyModel, 'watch');
    const stop = watchTallies(async () => {}, 10);
    try {
      watch.mock.results[0]?.value.emit('error', new Error('stream lost'));
      await vi.waitFor(() => expect(watch).toHaveBeenCalledTimes(2));
    } finally {
      await stop();
    }
  });
});
