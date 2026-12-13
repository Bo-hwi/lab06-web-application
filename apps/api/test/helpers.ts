import { createApp } from '../src/app.js';
import type { AuthUser } from '../src/middleware/verifyFirebaseToken.js';
import type { PublishPost } from '../src/realtime.js';
import type { UploadAvatar } from '../src/routes/avatar.js';

/** Fake Firebase verifier: only tokens listed here are valid. */
export const TEST_USERS: Record<string, AuthUser> = {
  'token-alice': { uid: 'uid-alice', name: 'Alice' },
  'token-bob': { uid: 'uid-bob', email: 'bob@example.com' },
};

/** Fake Cloudinary credentials: never real values. */
export const TEST_CLOUDINARY = {
  cloudName: 'demo',
  apiKey: 'test-api-key',
  apiSecret: 'test-api-secret',
};

export function createTestApp(
  uploadAvatar: UploadAvatar = async (uid) => `https://example.test/avatars/${uid}.png`,
  publishPost?: PublishPost,
) {
  return createApp({
    verifyIdToken: async (token) => {
      const user = TEST_USERS[token];
      if (!user) throw new Error('invalid token');
      return user;
    },
    cloudinary: TEST_CLOUDINARY,
    uploadAvatar,
    ...(publishPost ? { publishPost } : {}),
  });
}

export function evidenceUrl(uid = 'uid-alice', file = 'sample.jpg'): string {
  return `https://res.cloudinary.com/${TEST_CLOUDINARY.cloudName}/image/upload/v1/evidence-feed/${uid}/${file}`;
}

export function validPostBody(overrides: Record<string, unknown> = {}) {
  return {
    caption: 'SAMPLE evidence: match log screenshot',
    mediaUrl: evidenceUrl(),
    clientRequestId: crypto.randomUUID(),
    ...overrides,
  };
}
