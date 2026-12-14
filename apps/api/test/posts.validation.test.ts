import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp, evidenceUrl } from './helpers.js';

// Rejected before any database call, so no MongoDB is needed.
describe('POST /api/v2/posts guard and validation (no database)', () => {
  const app = createTestApp();
  const body = (overrides: Record<string, unknown> = {}) => ({
    caption: 'SAMPLE evidence: match log screenshot',
    mediaUrl: evidenceUrl(),
    ...overrides,
  });

  it('returns 401 without a token', async () => {
    const res = await request(app).post('/api/v2/posts').send(body());
    expect(res.status).toBe(401);
  });

  it('returns 401 for a forged token', async () => {
    const res = await request(app).post('/api/v2/posts').set('Authorization', 'Bearer forged').send(body());
    expect(res.status).toBe(401);
  });

  it.each([
    ['empty caption', { caption: '   ' }],
    ['caption over 500 chars', { caption: 'x'.repeat(501) }],
    ['http media url', { mediaUrl: 'http://res.cloudinary.com/demo/image/upload/v1/evidence-feed/uid-alice/a.jpg' }],
    ['missing mediaUrl', { mediaUrl: undefined }],
  ])('returns 400 (not 500) for %s', async (_label, override) => {
    const res = await request(app).post('/api/v2/posts').set('Authorization', 'Bearer token-alice').send(body(override));
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });

  it.each([
    ['another host', 'https://evil.example/evidence-feed/uid-alice/a.jpg'],
    ['another Cloudinary cloud', 'https://res.cloudinary.com/someone-else/image/upload/v1/evidence-feed/uid-alice/a.jpg'],
    ["another user's folder", evidenceUrl('uid-bob')],
  ])('returns 400 when mediaUrl points to %s', async (_label, mediaUrl) => {
    const res = await request(app).post('/api/v2/posts').set('Authorization', 'Bearer token-alice').send(body({ mediaUrl }));
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('mediaUrl must point to your own evidence folder on Cloudinary');
  });
});
