import type { LoginInput, RegisterInput } from '../types/auth';

export interface AppUser {
  uid: string;
  displayName: string;
}

/**
 * The UI talks to auth only through this interface.
 * Production uses the Firebase modular SDK (lib/firebase.ts); tests pass a fake.
 */
export interface AuthClient {
  readonly enabled: boolean;
  subscribe(onChange: (user: AppUser | null) => void): () => void;
  signIn(input: LoginInput): Promise<void>;
  register(input: RegisterInput): Promise<void>;
  signOut(): Promise<void>;
  /** Returns a fresh ID token, or null when signed out. */
  getIdToken(): Promise<string | null>;
}

export const disabledAuthClient: AuthClient = {
  enabled: false,
  subscribe: (onChange) => {
    onChange(null);
    return () => {};
  },
  signIn: async () => {
    throw new Error('Sign-in is not configured');
  },
  register: async () => {
    throw new Error('Sign-in is not configured');
  },
  signOut: async () => {},
  getIdToken: async () => null,
};