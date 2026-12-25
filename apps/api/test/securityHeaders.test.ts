import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { TEST_CLOUDINARY } from './helpers.js';

const WEB = 'https://lab06-web.vercel.app';

const EXPECTED: Array<[string, string]> = [
  ['content-security-policy', "default-src 'none'; frame-ancestors 'none'"],
  ['strict-transport-security', 'max-age=63072000; includeSubDomains; preload'],
  ['x-content-type-options', 'nosniff'],
  ['referrer-policy', 'no-referrer'],
  ['cross-origin-resource-policy', 'same-site'],
];

const app = createApp({
  verifyIdToken: async () => ({ uid: 'uid-test' }),
  cloudinary: TEST_CLOUDINARY,
  uploadAvatar: async () => 'https://example.test/a.png',
  allowedOrigins: [WEB],
});

describe('security headers', () => {
  it.each(EXPECTED)('sends %s on a normal response', async (name, value) => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.headers[name]).toBe(value);
  });

  it.each([
    ['401 without a token', 401, () => request(app).post('/api/v2/media/sign').send({})],
    ['404 for an unknown route', 404, () => request(app).get('/nope')],
    [
      'malformed JSON',
      400,
      () => request(app).post('/api/v2/posts').set('Content-Type', 'application/json').send('{'),
    ],
  ])('sends every header on an error response: %s', async (_name, status, send) => {
    const res = await send();
    expect(res.status).toBe(status);
    for (const [name, value] of EXPECTED) expect(res.headers[name]).toBe(value);
  });

  it('sends every header on a preflight and keeps the CORS allow-list working', async () => {
    const res = await request(app)
      .options('/api/v2/posts')
      .set('Origin', WEB)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'authorization,content-type,sentry-trace,baggage');
    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe(WEB);
    for (const [name, value] of EXPECTED) expect(res.headers[name]).toBe(value);
  });
});
