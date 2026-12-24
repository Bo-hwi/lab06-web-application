import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { TEST_CLOUDINARY } from './helpers.js';

const WEB = 'https://lab06-web.vercel.app';

function appWithOrigins(origins: string[]) {
  return createApp({
    verifyIdToken: async () => ({ uid: 'uid-test' }),
    cloudinary: TEST_CLOUDINARY,
    uploadAvatar: async () => 'https://example.test/a.png',
    allowedOrigins: origins,
  });
}

describe('CORS', () => {
  it('answers a preflight from the allowed web origin', async () => {
    const res = await request(appWithOrigins([WEB]))
      .options('/api/v2/media/sign')
      .set('Origin', WEB)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'authorization,content-type');

    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe(WEB);
    expect(res.headers['access-control-allow-headers']).toContain('Authorization');
  });

  it('allows the Sentry tracing headers that the web app sends', async () => {
    const res = await request(appWithOrigins([WEB]))
      .options('/api/v2/posts')
      .set('Origin', WEB)
      .set('Access-Control-Request-Method', 'GET')
      .set('Access-Control-Request-Headers', 'baggage,sentry-trace');

    expect(res.status).toBe(204);
    const allowed = String(res.headers['access-control-allow-headers']).toLowerCase().split(',');
    expect(allowed).toEqual(expect.arrayContaining(['sentry-trace', 'baggage']));
  });

  it('does not grant other origins', async () => {
    const res = await request(appWithOrigins([WEB])).get('/api/health').set('Origin', 'https://evil.example');
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('tolerates a trailing slash in the configured origin', async () => {
    const res = await request(appWithOrigins([`${WEB}/`])).get('/api/health').set('Origin', WEB);
    expect(res.headers['access-control-allow-origin']).toBe(WEB);
  });
});
