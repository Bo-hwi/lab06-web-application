import { createApp } from '../src/app.js';
import type { AuthUser } from '../src/middleware/verifyFirebaseToken.js';

/** Fake Firebase verifier: only tokens listed here are valid. */
export const TEST_USERS: Record<string, AuthUser> = {
  'token-alice': { uid: 'uid-alice', name: 'Alice' },
  'token-bob': { uid: 'uid-bob', email: 'bob@example.com' },
};

export function createTestApp() {
  return createApp({
    verifyIdToken: async (token) => {
      const user = TEST_USERS[token];
      if (!user) throw new Error('invalid token');
      return user;
    },
  });
}

export function validPostBody(overrides: Record<string, unknown> = {}) {
  return {
    caption: 'SAMPLE evidence: match log screenshot',
    mediaUrl: 'https://res.cloudinary.com/demo/image/upload/evidence-feed/uid-alice/sample.jpg',
    clientRequestId: crypto.randomUUID(),
    ...overrides,
  };
}