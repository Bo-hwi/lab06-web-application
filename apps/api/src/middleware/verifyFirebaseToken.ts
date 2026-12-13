import type { RequestHandler } from 'express';

export interface AuthUser {
  uid: string;
  name?: string;
  email?: string;
}

/** Verifies a Firebase ID token and returns the user it belongs to. Injected so tests need no Firebase project. */
export type VerifyIdToken = (idToken: string) => Promise<AuthUser>;

const BEARER = /^Bearer (\S+)$/;

export function createAuthGuard(verifyIdToken: VerifyIdToken): RequestHandler {
  return async (req, res, next) => {
    const match = BEARER.exec(req.headers.authorization ?? '');
    const token = match?.[1];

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