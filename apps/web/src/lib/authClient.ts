export interface AppUser {
  uid: string;
  displayName: string;
}

/**
 * The app talks to auth only through this interface.
 * Production uses Firebase (lib/firebaseAuthClient.ts); tests pass a fake.
 */
export interface AuthClient {
  readonly enabled: boolean;
  subscribe(onChange: (user: AppUser | null) => void): () => void;
  signIn(displayName: string): Promise<void>;
  signOut(): Promise<void>;
  /** Returns a fresh ID token, or null when signed out. Never returns the string "undefined". */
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
  signOut: async () => {},
  getIdToken: async () => null,
};
