import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp, evidenceUrl, validPostBody } from './helpers.js';

// These cases are rejected before any database call, so no MongoDB is needed.
describe('posts API guard and validation (no database)', () => {
  const app = createTestApp();

  it('returns 401 when the Authorization header is missing', async () => {
    const res = await request(app).post('/api/v2/posts').send(validPostBody());
    expect(res.status).toBe(401);
  });

  it('returns 401 for "Bearer undefined" sent by a signed-out client', async () => {
    const res = await request(app).post('/api/v2/posts').set('Authorization', 'Bearer undefined').send(validPostBody());
    expect(res.status).toBe(401);
  });

  it('returns 401 when the token is rejected by the verifier', async () => {
    const res = await request(app).post('/api/v2/posts').set('Authorization', 'Bearer forged').send(validPostBody());
    expect(res.status).toBe(401);
  });

  it('returns 401 on the verify route without a token', async () => {
    const res = await request(app).post('/api/v2/posts/0123456789abcdef01234567/verify');
    expect(res.status).toBe(401);
  });

  it.each([
    ['empty caption', { caption: '   ' }],
    ['caption over 500 chars', { caption: 'x'.repeat(501) }],
    ['http media url', { mediaUrl: 'http://res.cloudinary.com/demo/a.jpg' }],
    ['clientRequestId not a uuid', { clientRequestId: 'abc' }],
  ])('returns 400 (not 500) for %s', async (_label, override) => {
    const res = await request(app)
      .post('/api/v2/posts')
      .set('Authorization', 'Bearer token-alice')
      .send(validPostBody(override));
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });

  it.each([
    ['another host', 'https://evil.example/evidence-feed/uid-alice/a.jpg'],
    ['another Cloudinary account', 'https://res.cloudinary.com/someone-else/image/upload/v1/evidence-feed/uid-alice/a.jpg'],
    ["another user's folder", evidenceUrl('uid-bob')],
  ])('returns 400 when mediaUrl points to %s', async (_label, mediaUrl) => {
    const res = await request(app)
      .post('/api/v2/posts')
      .set('Authorization', 'Bearer token-alice')
      .send(validPostBody({ mediaUrl }));
    expect(res.status).toBe(400);
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/v2/posts')
      .set('Authorization', 'Bearer token-alice')
      .set('Content-Type', 'application/json')
      .send('{"caption":');
    expect(res.status).toBe(400);
  });

  it('returns 400 for an invalid post id on verify', async () => {
    const res = await request(app).post('/api/v2/posts/not-an-id/verify').set('Authorization', 'Bearer token-alice');
    expect(res.status).toBe(400);
  });
});