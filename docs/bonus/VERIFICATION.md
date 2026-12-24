# Bonus — Verification

Only output that was actually run is recorded here. Windows, Node 26.12.1, 2026-12-24, at `e14515c`, the last code commit.

| Check | Command | Actual result | Bonus |
|-------|---------|---------------|-------|
| Typecheck | `npm run typecheck` | exit 0 | all |
| Lint | `npm run lint` | exit 0, no warnings | all |
| Web tests | `npm test -w apps/web` | `Test Files  14 passed (14)`, `Tests  82 passed (82)` | A1, A4 |
| API tests | `npm test -w apps/api` | `Test Files  8 passed (8)`, `Tests  68 passed (68)` | A2, A4 |
| MCP package tests | `npm test -w packages/mcp-audit-server` | `Test Files  9 passed (9)`, `Tests  52 passed (52)` | A3 |
| E2E with axe, CSP and keyboard checks, on the production build | `npm run test:e2e` | `19 passed (31.6s)` | A1, A4 |
| Offline post in Chrome, by hand | see `A1.md` | "Pending sync", then `sign` 200, `upload` 200, `posts` 201 | A1 |
| CSP enforced with the real Firebase and Pusher configuration | see `A4.md` | `violations: 0` | A4 |
| Lighthouse accessibility, `/` and `/man-dan` | `npx lighthouse@13.9.1` | 100 and 100 | A4 |
| Migrations over a PostgreSQL socket (PGlite) | `npm run db:deploy -w apps/api` | "All migrations have been successfully applied." | A2 |
| PR review, dry run | `npm run review:pr -w packages/mcp-audit-server` | table in `A3.md` | A3 |

## Needs the repository owner

| Item | What is needed |
|------|----------------|
| Roles and audit log on a hosted database | `DATABASE_URL` from Neon |
| AI summary in the PR review | New `GEMINI_API_KEY` secret and a pull request |
| Security headers in production, then an enforcing CSP | Deploying this branch |
