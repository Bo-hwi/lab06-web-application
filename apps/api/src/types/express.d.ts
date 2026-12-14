import type { AuthUser } from '../middleware/verifyFirebaseToken.js';

declare global {
  namespace Express {
    interface Request {
      /** Set by the Firebase auth guard on authenticated routes. */
      user?: AuthUser;
    }
  }
}

export {};
