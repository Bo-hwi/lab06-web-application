import { createContext, use } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../hooks/useAuth';
import type { AuthState } from '../hooks/useAuth';
import { disabledAuthClient } from '../lib/authClient';
import type { AuthClient } from '../lib/authClient';
import type { PusherClientConfig } from '../lib/env';

/**
 * Split context: the client and the realtime settings never change, so components that only call them
 * do not render again when the user signs in or out.
 */
const AuthClientContext = createContext<AuthClient>(disabledAuthClient);
const RealtimeContext = createContext<PusherClientConfig | null>(null);
const AuthStateContext = createContext<AuthState>({ status: 'ready', user: null });

export interface SessionProviderProps {
  authClient: AuthClient;
  realtime?: PusherClientConfig | null;
  children: ReactNode;
}

export function SessionProvider({ authClient, realtime = null, children }: SessionProviderProps) {
  const auth = useAuth(authClient);
  return (
    <AuthClientContext value={authClient}>
      <RealtimeContext value={realtime}>
        <AuthStateContext value={auth}>{children}</AuthStateContext>
      </RealtimeContext>
    </AuthClientContext>
  );
}

export const useAuthClient = () => use(AuthClientContext);
export const useRealtimeConfig = () => use(RealtimeContext);
export const useSession = () => use(AuthStateContext);
