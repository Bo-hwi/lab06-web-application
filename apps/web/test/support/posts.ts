import type { Post } from '../../src/types/post';

let counter = 0;

/** Builds a valid SAMPLE post; every call gets a fresh _id unless one is given. */
export function makePost(overrides: Partial<Post> = {}): Post {
  counter += 1;
  return {
    _id: `post-${counter}`,
    authorUid: 'uid-sample',
    username: 'SAMPLE moderator',
    caption: `SAMPLE evidence ${counter}`,
    mediaUrl: `https://res.cloudinary.com/demo/image/upload/sample-${counter}.jpg`,
    createdAt: new Date(Date.UTC(2026, 8, 23, 10, counter)).toISOString(),
    ...overrides,
  };
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}