import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut, updateProfile } from 'firebase/auth';
import type { AuthClient } from './authClient';
import { disabledAuthClient } from './authClient';
import { readFirebaseConfig } from './env';

/** Firebase modular SDK (tree-shakeable imports). Falls back to a disabled client when VITE_FIREBASE_* is missing. */
export function createFirebaseAuthClient(): AuthClient {
  const config = readFirebaseConfig();
  if (!config) return disabledAuthClient;

  const auth = getAuth(initializeApp(config));

  return {
    enabled: true,
    subscribe: (onChange) =>
      onAuthStateChanged(auth, (user) => {
        onChange(user ? { uid: user.uid, displayName: user.displayName ?? user.email ?? 'Member' } : null);
      }),
    signIn: async (displayName) => {
      const credential = await signInWithPopup(auth, new GoogleAuthProvider());
      const trimmed = displayName.trim();
      if (trimmed && trimmed !== credential.user.displayName) {
        await updateProfile(credential.user, { displayName: trimmed });
      }
    },
    signOut: () => signOut(auth),
    getIdToken: async () => {
      const user = auth.currentUser;
      return user ? user.getIdToken() : null;
    },
  };
}
