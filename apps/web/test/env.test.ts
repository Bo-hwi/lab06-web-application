import { describe, expect, it } from 'vitest';
import { parseClientEnv, readFirebaseConfig, readPusherConfig } from '../src/lib/env';

describe('parseClientEnv', () => {
  it('defaults the API base URL to same origin', () => {
    expect(parseClientEnv({}).VITE_API_BASE_URL).toBe('');
  });

  it('drops keys that are not public client config', () => {
    const parsed = parseClientEnv({
      VITE_PUSHER_KEY: 'pk',
      VITE_CLOUDINARY_API_SECRET: 'must-not-leak', // check-env-leaks: allow (fake value)
      CLOUDINARY_API_SECRET: 'must-not-leak', // check-env-leaks: allow (fake value)
    });
    expect(parsed).not.toHaveProperty('VITE_CLOUDINARY_API_SECRET');
    expect(parsed).not.toHaveProperty('CLOUDINARY_API_SECRET');
    expect(JSON.stringify(parsed)).not.toContain('must-not-leak');
  });

  it('throws a readable error for a wrongly typed value', () => {
    expect(() => parseClientEnv({ VITE_PUSHER_KEY: 42 })).toThrow(/Invalid client environment[\s\S]*VITE_PUSHER_KEY/);
  });

  it('treats an empty string as a configuration error', () => {
    expect(() => parseClientEnv({ VITE_FIREBASE_API_KEY: '' })).toThrow(/VITE_FIREBASE_API_KEY/);
  });
});

describe('optional integrations', () => {
  it('returns null when Firebase is only partly configured', () => {
    expect(readFirebaseConfig(parseClientEnv({ VITE_FIREBASE_API_KEY: 'k' }))).toBeNull();
  });

  it('returns the Firebase config when all four keys are present', () => {
    const env = parseClientEnv({
      VITE_FIREBASE_API_KEY: 'k',
      VITE_FIREBASE_AUTH_DOMAIN: 'd',
      VITE_FIREBASE_PROJECT_ID: 'p',
      VITE_FIREBASE_APP_ID: 'a',
    });
    expect(readFirebaseConfig(env)).toEqual({ apiKey: 'k', authDomain: 'd', projectId: 'p', appId: 'a' });
  });

  it('returns the Pusher config only with key and cluster', () => {
    expect(readPusherConfig(parseClientEnv({ VITE_PUSHER_KEY: 'k' }))).toBeNull();
    expect(readPusherConfig(parseClientEnv({ VITE_PUSHER_KEY: 'k', VITE_PUSHER_CLUSTER: 'ap1' }))).toEqual({
      key: 'k',
      cluster: 'ap1',
    });
  });
});