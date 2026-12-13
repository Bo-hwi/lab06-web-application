import type { AuthUser } from '../middleware/verifyFirebaseToken.js';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export {};
