import { useEffect, useState } from 'react';
import type { AppUser, AuthClient } from '../lib/authClient';

export type AuthState = { status: 'loading'; user: null } | { status: 'ready'; user: AppUser | null };

/**
 * Subscribes to auth changes once per client.
 * The dependency list is [client] only: form fields such as a username must never be listed here,
 * or every keystroke would tear down and recreate the auth listener (slide 4 "auth storm").
 */
export function useAuth(client: AuthClient): AuthState {
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null });

  useEffect(() => {
    const unsubscribe = client.subscribe((user) => setState({ status: 'ready', user }));
    return unsubscribe;
  }, [client]);

  return state;
}
