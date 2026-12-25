import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { createMemoryRateLimiter } from '../src/middleware/rateLimit.js';
import { TEST_CLOUDINARY } from './helpers.js';

describe('sliding-window rate limiter', () => {
  it('counts the last window, not fixed intervals, and separates keys', async () => {
    let time = 0;
    const limiter = createMemoryRateLimiter({ limit: 2, windowMs: 1000 }, () => time);
    expect((await limiter.hit('a')).allowed).toBe(true);
    time = 900;
    expect((await limiter.hit('a')).allowed).toBe(true);
    time = 999;
    expect(await limiter.hit('a')).toEqual({ allowed: false, retryAfterSeconds: 1 });
    expect((await limiter.hit('b')).allowed).toBe(true);
    time = 1001; // The hit at 0 has left the window; the one at 900 has not.
    expect((await limiter.hit('a')).allowed).toBe(true);
    expect((await limiter.hit('a')).allowed).toBe(false);
  });

  it('answers 429 with Retry-After on /media/sign, per user', async () => {
    const app = createApp({
      verifyIdToken: async (token) => ({ uid: token }),
      cloudinary: TEST_CLOUDINARY,
      uploadAvatar: async () => 'https://example.test/a.png',
      signLimiter: createMemoryRateLimiter({ limit: 1, windowMs: 60_000 }),
    });
    const sign = (uid: string) =>
      request(app).post('/api/v2/media/sign').set('Authorization', `Bearer ${uid}`).send({ mimeType: 'image/png', size: 10 });

    expect((await sign('alice')).status).toBe(200);
    const limited = await sign('alice');
    expect(limited.status).toBe(429);
    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
    expect((await sign('bob')).status).toBe(200);
  });
});
