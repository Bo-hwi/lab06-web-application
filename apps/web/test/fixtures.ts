import { vi } from 'vitest';
import type { AppUser, AuthClient } from '../src/lib/authClient';
import type { Post } from '../src/types/post';

let counter = 0;

export function makePost(overrides: Partial<Post> = {}): Post {
  counter += 1;
  const id = `post-${counter}`;
  return {
    _id: id,
    authorUid: 'uid-alice',
    username: 'Alice',
    caption: `SAMPLE evidence ${counter}`,
    mediaUrl: `https://res.cloudinary.com/demo/image/upload/v1/evidence-feed/uid-alice/${id}.jpg`,
    clientRequestId: crypto.randomUUID(),
    verifiedBy: [],
    createdAt: '2026-12-13T10:00:00.000Z',
    updatedAt: '2026-12-13T10:00:00.000Z',
    ...overrides,
  };
}

/** Fake auth client that counts subscriptions and lets a test push auth changes. */
export function createFakeAuthClient(initialUser: AppUser | null = null) {
  const listeners = new Set<(user: AppUser | null) => void>();
  const subscribe = vi.fn((onChange: (user: AppUser | null) => void) => {
    listeners.add(onChange);
    onChange(initialUser);
    return () => {
      listeners.delete(onChange);
    };
  });

  const client: AuthClient = {
    enabled: true,
    subscribe,
    signIn: vi.fn(async () => {}),
    signOut: vi.fn(async () => {}),
    getIdToken: vi.fn(async () => (initialUser ? 'token-alice' : null)),
  };

  return {
    client,
    subscribe,
    activeListeners: () => listeners.size,
    emit: (user: AppUser | null) => listeners.forEach((listener) => listener(user)),
  };
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
