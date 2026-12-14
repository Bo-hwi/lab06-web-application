import type { RequestHandler } from 'express';

export interface AuthUser {
  uid: string;
  name?: string;
  email?: string;
}

/** Verifies a Firebase ID token and returns its user. Injected, so tests need no Firebase project. */
export type VerifyIdToken = (idToken: string) => Promise<AuthUser>;

const BEARER = /^Bearer (\S+)$/;

/**
 * Runs before any body validation: an anonymous caller gets 401 and learns nothing
 * about which MIME types or sizes the API accepts.
 */
export function createAuthGuard(verifyIdToken: VerifyIdToken): RequestHandler {
  return async (req, res, next) => {
    const token = BEARER.exec(req.headers.authorization ?? '')?.[1];

    // A signed-out client that interpolates a missing token sends the literal string "undefined".
    if (!token || token === 'undefined' || token === 'null') {
      res.status(401).json({ error: 'Missing bearer token' });
      return;
    }

    try {
      req.user = await verifyIdToken(token);
    } catch {
      res.status(401).json({ error: 'Invalid or expired token' });
      return;
    }

    next();
  };
}
