import type { PrismaClient } from '../generated/prisma/client.js';
import type { Prisma } from '../generated/prisma/client.js';
import { HttpError } from '../middleware/httpError.js';

export const ROLE_NAMES = ['admin', 'moderator', 'member'] as const;
export type RoleName = (typeof ROLE_NAMES)[number];

export interface RoleChange {
  targetId: string;
  role: RoleName;
  action: 'grant' | 'revoke';
  reason: string;
}

export interface AuditEntry {
  id: string;
  actorId: string;
  targetId: string;
  action: string;
  details: unknown;
  actionTimestamp: string;
}

export interface RbacService {
  /** Throws 403 unless `actorId` is an admin. Returns the target's roles after the change. */
  changeRole(actorId: string, change: RoleChange): Promise<string[]>;
  /** Newest first. Throws 403 unless `actorId` is an admin. */
  listAudit(actorId: string, targetId: string, limit: number): Promise<AuditEntry[]>;
}

type Tx = Prisma.TransactionClient;

async function requireAdmin(tx: Tx, uid: string): Promise<void> {
  const membership = await tx.userRole.findFirst({ where: { userId: uid, role: { name: 'admin' } } });
  if (!membership) throw new HttpError(403, 'Admin role required');
}

async function appendAudit(tx: Tx, entry: { actorId: string; targetId: string; action: string; details: object }) {
  const details = JSON.stringify(entry.details);
  // Tagged template: every ${} is sent as a bound parameter, never concatenated into the SQL text.
  await tx.$executeRaw`
    INSERT INTO "moderation_audit_log" ("id", "actor_id", "target_id", "action", "details")
    VALUES (gen_random_uuid(), ${entry.actorId}, ${entry.targetId}, ${entry.action}, ${details}::jsonb)`;
}

export function createRbacService(prisma: PrismaClient): RbacService {
  return {
    changeRole: (actorId, { targetId, role: roleName, action, reason }) =>
      // The role change and its audit entry are committed together or not at all.
      prisma.$transaction(async (tx) => {
        // Role changes run one at a time, so two admins cannot remove each other and leave no admin behind.
        await tx.$queryRaw`SELECT "id" FROM "roles" WHERE "name" = 'admin' FOR UPDATE`;
        await requireAdmin(tx, actorId);

        const role = await tx.role.findUniqueOrThrow({ where: { name: roleName } });
        const key = { userId_roleId: { userId: targetId, roleId: role.id } };
        const existing = await tx.userRole.findUnique({ where: key });

        if (action === 'grant' && !existing) {
          await tx.user.upsert({ where: { id: targetId }, create: { id: targetId }, update: {} });
          await tx.userRole.create({ data: { userId: targetId, roleId: role.id } });
          await appendAudit(tx, { actorId, targetId, action: 'role.grant', details: { role: roleName, reason } });
        }
        if (action === 'revoke' && existing) {
          if (roleName === 'admin' && (await tx.userRole.count({ where: { roleId: role.id } })) === 1) {
            throw new HttpError(409, 'Cannot remove the last admin');
          }
          await tx.userRole.delete({ where: key });
          await appendAudit(tx, { actorId, targetId, action: 'role.revoke', details: { role: roleName, reason } });
        }

        const roles = await tx.userRole.findMany({ where: { userId: targetId }, include: { role: true } });
        return roles.map((entry) => entry.role.name).sort();
      }),

    listAudit: (actorId, targetId, limit) =>
      prisma.$transaction(async (tx) => {
        await requireAdmin(tx, actorId);
        const rows = await tx.moderationAuditLog.findMany({
          where: { targetId },
          orderBy: { actionTimestamp: 'desc' },
          take: limit,
        });
        return rows.map((row) => ({ ...row, actionTimestamp: row.actionTimestamp.toISOString() }));
      }),
  };
}

/** The first admin cannot be granted through the API; `npm run rbac:first-admin` calls this once. */
export async function grantFirstAdmin(prisma: PrismaClient, uid: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const [role] = await tx.$queryRaw<Array<{ id: number }>>`SELECT "id" FROM "roles" WHERE "name" = 'admin' FOR UPDATE`;
    if (!role) throw new Error('Roles are missing: run the migrations first');
    if ((await tx.userRole.count({ where: { roleId: role.id } })) > 0) throw new Error('An admin already exists');
    await tx.user.upsert({ where: { id: uid }, create: { id: uid }, update: {} });
    await tx.userRole.create({ data: { userId: uid, roleId: role.id } });
    await appendAudit(tx, { actorId: 'system', targetId: uid, action: 'role.grant', details: { role: 'admin', reason: 'first admin' } });
  });
}
