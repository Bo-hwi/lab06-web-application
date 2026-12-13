import { createHash } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp, TEST_CLOUDINARY } from './helpers.js';

const FIVE_MB = 5 * 1024 * 1024;

/** Cloudinary's documented algorithm, written independently of the SDK: sorted key=value pairs joined by &, then the secret, SHA-1 hex. */
function expectedSignature(params: Record<string, string | number>, secret: string): string {
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');
  return createHash('sha1').update(toSign + secret).digest('hex');
}

describe('POST /api/v2/media/sign', () => {
  const app = createTestApp();
  const sign = (body: unknown, token = 'token-alice') =>
    request(app).post('/api/v2/media/sign').set('Authorization', `Bearer ${token}`).send(body as object);

  it('returns 401 without a token', async () => {
    const res = await request(app).post('/api/v2/media/sign').send({ mimeType: 'image/png', size: 1000 });
    expect(res.status).toBe(401);
  });

  it.each([
    ['gif mime type', { mimeType: 'image/gif', size: 1000 }],
    ['svg mime type', { mimeType: 'image/svg+xml', size: 1000 }],
    ['size over 5 MB', { mimeType: 'image/png', size: FIVE_MB + 1 }],
    ['zero size', { mimeType: 'image/png', size: 0 }],
    ['fractional size', { mimeType: 'image/png', size: 10.5 }],
    ['missing fields', {}],
  ])('returns 400 for %s', async (_label, body) => {
    const res = await sign(body);
    expect(res.status).toBe(400);
  });

  it('accepts exactly 5 MB', async () => {
    const res = await sign({ mimeType: 'image/webp', size: FIVE_MB });
    expect(res.status).toBe(200);
  });

  it('returns a signature that Cloudinary would accept, scoped to the caller folder', async () => {
    const res = await sign({ mimeType: 'image/jpeg', size: 2048 });

    expect(res.status).toBe(200);
    expect(res.body.cloudName).toBe(TEST_CLOUDINARY.cloudName);
    expect(res.body.apiKey).toBe(TEST_CLOUDINARY.apiKey);
    expect(res.body.folder).toBe('evidence-feed/uid-alice');
    expect(res.body.allowedFormats).toBe('jpg');
    expect(Math.abs(res.body.timestamp - Date.now() / 1000)).toBeLessThan(5);

    const recomputed = expectedSignature(
      { timestamp: res.body.timestamp, folder: res.body.folder, allowed_formats: res.body.allowedFormats },
      TEST_CLOUDINARY.apiSecret,
    );
    expect(res.body.signature).toBe(recomputed);
  });

  it('never returns the API secret or a fake ttl field', async () => {
    const res = await sign({ mimeType: 'image/png', size: 2048 });
    expect(JSON.stringify(res.body)).not.toContain(TEST_CLOUDINARY.apiSecret);
    expect(res.body).not.toHaveProperty('ttl');
  });
});
