import { vi } from 'vitest';
import type { AppUser, AuthClient } from '../../src/lib/authClient';

/** Fake AuthClient that counts subscriptions and live listeners. */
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
    register: vi.fn(async () => {}),
    signOut: vi.fn(async () => {}),
    getIdToken: vi.fn(async () => null),
  };

  return {
    client,
    subscribe,
    activeListeners: () => listeners.size,
    emit: (user: AppUser | null) => listeners.forEach((listener) => listener(user)),
  };
}