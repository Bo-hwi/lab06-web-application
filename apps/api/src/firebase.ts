import { cert, initializeApp } from 'firebase-admin/app';
import type { ServiceAccount } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import type { VerifyIdToken } from './middleware/verifyFirebaseToken.js';

/** Builds a token verifier from a base64-encoded service account JSON (server-only secret). */
export function createFirebaseVerifier(serviceAccountBase64: string): VerifyIdToken {
  const json = Buffer.from(serviceAccountBase64, 'base64').toString('utf8');
  const serviceAccount = JSON.parse(json) as ServiceAccount;
  const auth = getAuth(initializeApp({ credential: cert(serviceAccount) }));

  return async (idToken) => {
    const decoded = await auth.verifyIdToken(idToken);
    const name: unknown = decoded['name'];
    return {
      uid: decoded.uid,
      ...(typeof name === 'string' ? { name } : {}),
      ...(decoded.email ? { email: decoded.email } : {}),
    };
  };
}
