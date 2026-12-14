import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import type { AuthClient } from './authClient';
import { disabledAuthClient } from './authClient';
import { readFirebaseConfig } from './env';

/**
 * Firebase modular SDK: named, tree-shakeable imports instead of the v8 `firebase.auth()` namespace.
 * Falls back to a disabled client when the VITE_FIREBASE_* keys are missing.
 */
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
    signIn: async ({ email, password }) => {
      await signInWithEmailAndPassword(auth, email, password);
    },
    register: async ({ email, password, displayName }) => {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(credential.user, { displayName });
    },
    signOut: () => signOut(auth),
    getIdToken: async () => {
      const user = auth.currentUser;
      return user ? user.getIdToken() : null;
    },
  };
}