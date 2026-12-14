import { useEffect, useState } from 'react';
import type { AppUser, AuthClient } from '../lib/authClient';

export type AuthState = { status: 'loading'; user: null } | { status: 'ready'; user: AppUser | null };

/**
 * Subscribes to auth changes once per client and unsubscribes on unmount.
 * The only dependency is `client`, which is created once at startup. Form fields such as
 * a username must never be listed here: the legacy `[user, username]` list tore down and
 * recreated the Firebase listener on every keystroke.
 */
export function useAuth(client: AuthClient): AuthState {
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null });

  useEffect(() => {
    const unsubscribe = client.subscribe((user) => setState({ status: 'ready', user }));
    return unsubscribe;
  }, [client]);

  return state;
}