import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, fetchPosts, toggleVerify } from '../src/api/client';
import { jsonResponse, makePost } from './fixtures';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('api client', () => {
  it('parses a valid feed', async () => {
    const posts = [makePost(), makePost()];
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(posts)));
    await expect(fetchPosts()).resolves.toEqual(posts);
  });

  it('throws ApiError with the status when res.ok is false (500)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ error: 'Internal server error' }, 500)));
    const error = await fetchPosts().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(500);
  });

  it('rejects a payload that does not match the schema', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse([{ _id: 'x', caption: 42 }])));
    await expect(fetchPosts()).rejects.toThrow();
  });

  it('sends the bearer token on verify and surfaces 401', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ error: 'Invalid or expired token' }, 401));
    vi.stubGlobal('fetch', fetchMock);

    const error = await toggleVerify('post-1', 'token-abc').catch((err: unknown) => err);
    expect((error as ApiError).status).toBe(401);
    expect((error as ApiError).message).toBe('Invalid or expired token');

    const init = fetchMock.mock.calls[0]?.at(1) as RequestInit | undefined;
    expect(init?.headers).toEqual({ Authorization: 'Bearer token-abc' });
  });
});
