import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { PrismaPGlite } from 'pglite-prisma-adapter';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { createRbacService, grantFirstAdmin } from '../src/rbac/rbacService.js';
import { TEST_CLOUDINARY, TEST_USERS, createTestApp } from './helpers.js';

const MIGRATIONS = new URL('../prisma/migrations/', import.meta.url);

/** PGlite is PostgreSQL compiled to WebAssembly: the real migration files run against a real Postgres engine. */
describe('RBAC and moderation ledger on PostgreSQL (PGlite)', () => {
  let db: PGlite;
  let prisma: PrismaClient;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    db = new PGlite();
    for (const entry of readdirSync(MIGRATIONS, { withFileTypes: true })) {
      if (entry.isDirectory()) await db.exec(readFileSync(new URL(`${entry.name}/migration.sql`, MIGRATIONS), 'utf8'));
    }
    prisma = new PrismaClient({ adapter: new PrismaPGlite(db) });
    app = createApp({
      verifyIdToken: async (token) => {
        const user = TEST_USERS[token];
        if (!user) throw new Error('invalid token');
        return user;
      },
      cloudinary: TEST_CLOUDINARY,
      uploadAvatar: async () => 'https://example.test/a.png',
      rbac: createRbacService(prisma),
    });
  });

  beforeEach(async () => {
    // The ledger refuses to be emptied, so each test looks only at entries for its own target.
    await prisma.user.deleteMany();
    await grantFirstAdmin(prisma, 'uid-alice');
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await db.close();
  });

  const change = (token: string, body: object) =>
    request(app).post('/api/v2/admin/roles').set('Authorization', `Bearer ${token}`).send(body);
  const audit = (token: string, targetId: string) =>
    request(app).get('/api/v2/admin/audit').query({ targetId }).set('Authorization', `Bearer ${token}`);

  it('lets an admin grant and revoke a role and records both, newest first', async () => {
    const targetId = 'uid-grant';
    const granted = await change('token-alice', { targetId, role: 'moderator', action: 'grant', reason: 'SAMPLE promotion' });
    expect(granted.status).toBe(200);
    expect(granted.body).toEqual({ targetId, roles: ['moderator'] });

    const revoked = await change('token-alice', { targetId, role: 'moderator', action: 'revoke', reason: 'SAMPLE end' });
    expect(revoked.body.roles).toEqual([]);

    const log = await audit('token-alice', targetId);
    expect(log.status).toBe(200);
    expect(log.body.map((entry: { action: string }) => entry.action)).toEqual(['role.revoke', 'role.grant']);
    expect(log.body[1]).toMatchObject({
      actorId: 'uid-alice',
      targetId,
      details: { role: 'moderator', reason: 'SAMPLE promotion' },
    });
  });

  it('refuses a non-admin with 403 and writes nothing', async () => {
    const targetId = 'uid-forbidden';
    const res = await change('token-bob', { targetId: 'uid-bob', role: 'admin', action: 'grant', reason: 'let me in' });
    expect(res.status).toBe(403);
    expect((await audit('token-bob', targetId)).status).toBe(403);
    expect((await audit('token-alice', 'uid-bob')).body).toEqual([]);
  });

  it('requires a token (401) and a valid body (400)', async () => {
    expect((await request(app).post('/api/v2/admin/roles').send({})).status).toBe(401);
    expect((await change('token-alice', { targetId: 'x', role: 'root', action: 'grant', reason: 'r' })).status).toBe(400);
  });

  it('does not log a change that changes nothing', async () => {
    const body = { targetId: 'uid-twice', role: 'member', action: 'grant', reason: 'SAMPLE' };
    await change('token-alice', body);
    await change('token-alice', body);
    expect((await audit('token-alice', 'uid-twice')).body).toHaveLength(1);
  });

  it('keeps the last admin', async () => {
    const res = await change('token-alice', { targetId: 'uid-alice', role: 'admin', action: 'revoke', reason: 'oops' });
    expect(res.status).toBe(409);
    await expect(grantFirstAdmin(prisma, 'uid-mallory')).rejects.toThrow('An admin already exists');
  });

  it('stores SQL in a reason as plain text', async () => {
    const reason = `'); DROP TABLE "moderation_audit_log"; --`;
    await change('token-alice', { targetId: 'uid-inject', role: 'member', action: 'grant', reason });
    const log = await audit('token-alice', 'uid-inject');
    expect(log.body[0].details.reason).toBe(reason);
  });

  it.each([
    ['UPDATE', `UPDATE "moderation_audit_log" SET "action" = 'edited'`],
    ['DELETE', `DELETE FROM "moderation_audit_log"`],
    ['TRUNCATE', `TRUNCATE "moderation_audit_log"`],
  ])('the database rejects %s on the ledger', async (_name, sql) => {
    await expect(db.exec(sql)).rejects.toThrow('append-only');
  });

  it('enforces foreign keys and has the required indexes', async () => {
    await expect(prisma.userRole.create({ data: { userId: 'nobody', roleId: 1 } })).rejects.toThrow();
    const { rows } = await db.query<{ indexdef: string }>(`SELECT indexdef FROM pg_indexes WHERE schemaname = 'public'`);
    const defs = rows.map((row) => row.indexdef).join('\n');
    expect(defs).toContain('(target_id, action_timestamp)');
    expect(defs).toContain('(user_id, role_id)');
    expect(defs).toContain('user_roles USING btree (role_id)');
  });
});

describe('without DATABASE_URL', () => {
  it('has no admin routes', async () => {
    const res = await request(createTestApp()).get('/api/v2/admin/audit').set('Authorization', 'Bearer token-alice');
    expect(res.status).toBe(404);
  });
});
