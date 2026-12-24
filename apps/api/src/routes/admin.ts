import { Router } from 'express';
import type { Request, RequestHandler } from 'express';
import { z } from 'zod';
import { HttpError } from '../middleware/httpError.js';
import { ROLE_NAMES } from '../rbac/rbacService.js';
import type { RbacService } from '../rbac/rbacService.js';

const Uid = z.string().trim().min(1).max(128);

const RoleChangeSchema = z.object({
  targetId: Uid,
  role: z.enum(ROLE_NAMES),
  action: z.enum(['grant', 'revoke']),
  reason: z.string().trim().min(1).max(500),
});

const AuditQuerySchema = z.object({
  targetId: Uid,
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

function uidOf(req: Request): string {
  if (!req.user) throw new HttpError(401, 'Not authenticated');
  return req.user.uid;
}

/** Role governance. The admin check itself is in the service, inside the same transaction as the change. */
export function createAdminRouter(requireAuth: RequestHandler, rbac: RbacService): Router {
  const router = Router();
  router.use(requireAuth);

  router.post('/roles', async (req, res) => {
    const change = RoleChangeSchema.parse(req.body);
    res.json({ targetId: change.targetId, roles: await rbac.changeRole(uidOf(req), change) });
  });

  router.get('/audit', async (req, res) => {
    const { targetId, limit } = AuditQuerySchema.parse(req.query);
    res.json(await rbac.listAudit(uidOf(req), targetId, limit));
  });

  return router;
}
