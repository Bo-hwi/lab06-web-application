import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTestApp } from './helpers.js';
import { PostModel } from '../src/models/Post.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Express 5 app (no database)', () => {
  const app = createTestApp();

  it('answers the health check', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('returns JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/v2/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Not found' });
  });

  it('returns 400 for a malformed JSON body', async () => {
    const res = await request(app).post('/api/v2/posts').set('Content-Type', 'application/json').send('{"caption":');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Malformed JSON body' });
  });

  it('turns a rejected promise in an async route into a 500 JSON response (no try/catch in the route)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(PostModel, 'find').mockImplementation(() => {
      throw new Error('database unavailable');
    });

    const res = await request(app).get('/api/v2/posts');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Internal server error' });
    expect(JSON.stringify(res.body)).not.toContain('database unavailable');
  });
});
