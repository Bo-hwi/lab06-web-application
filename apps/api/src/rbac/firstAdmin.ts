/** Usage: npm run rbac:first-admin -w apps/api -- <firebase-uid>. Needs DATABASE_URL and applied migrations. */
import { createPostgresClient } from './postgres.js';
import { grantFirstAdmin } from './rbacService.js';

const uid = process.argv[2];
const url = process.env['DATABASE_URL'];
if (!uid || !url) {
  console.error('Usage: npm run rbac:first-admin -w apps/api -- <firebase-uid> (with DATABASE_URL set)');
  process.exit(1);
}

const prisma = createPostgresClient(url);
try {
  await grantFirstAdmin(prisma, uid);
  console.log('First admin granted');
} finally {
  await prisma.$disconnect();
}
