# Homework 1 — Verification

Only output that was actually run and pasted is recorded here. Anything else is `NOT RUN` with a reason.

## Results

| Check | Command / action | Actual result (pasted) | AC |
|-------|------------------|------------------------|----|
| Real `.env` files are ignored | `git check-ignore -v apps/web/.env apps/api/.env .env.example` | `.gitignore:10:.env      apps/web/.env`<br>`.gitignore:10:.env      apps/api/.env`<br>`.gitignore:12:!.env.example     .env.example` | AC-14 |
| `.env.example` is committable | `git status --short` | `?? .env.example` (listed as untracked, not ignored) | AC-14 |
| Mongoose 8 with patched driver line | `npm ls mongodb` | `mongoose@8.24.13` → `mongodb@6.22.0` | AC-15 |
| Remaining driver advisories | `npm audit` | 2 critical: GHSA-qmhq-mh7j-xr7c, GHSA-c5cf-gf4q-92vj (accepted risk, see audit C1-1) | — |
| Strict typecheck | `npm run typecheck` | `@lab06/api` and `@lab06/web` complete with no errors | AC-02 |
| Lint (incl. `no-explicit-any`) | `npm run lint` | `eslint . --max-warnings=0` completes with no output | AC-02 |
| API tests | `npm test -w apps/api` | `✓ test/auth-and-validation.test.ts (10 tests)`<br>`✓ test/posts.db.test.ts (7 tests)`<br>`Test Files  2 passed (2)`<br>`Tests  17 passed (17)` | AC-04, AC-05, AC-10, AC-15 |

The third `check-ignore` line matches the negation pattern `!.env.example`, which means the template is explicitly **not** ignored.

### What the 17 API tests cover

| AC | Test |
|----|------|
| AC-04 | 401 with no header, with `Bearer undefined`, with a forged token, and on the verify route |
| AC-05 | 400 (not 500) for empty caption, caption > 500, `http:` media URL, non-UUID `clientRequestId`, malformed JSON, invalid post id |
| AC-10 | Same `clientRequestId` twice → 201 then 200 with the same `_id`, one document; another user reusing it → 409 |
| AC-15 | `createdAt: -1` index and unique `clientRequestId` index exist; GET returns newest first |
| — | Author fields come from the token, not the request body; verify toggles `verifiedBy`; 404 for a missing post |

## Not run yet

| AC | Reason |
|----|--------|
| AC-01, AC-03, AC-06 – AC-09, AC-11 – AC-13 | Features not implemented yet (commits 3–6) |
| AC-14 bundle scan | Web bundle has no env usage yet; run after commit 5 |
| Real Firebase token against the running API | Needs a service account in `apps/api/.env`; planned for the commit 7 demo |

## Rubric checklist (slide 33)

| Rubric item | Status |
|-------------|--------|
| Strict TypeScript mode with Zod runtime validation | partial — API bodies validated with Zod; client pending |
| React 19 `createRoot`, no `ReactDOM.render` | done (scaffold, `8521c24`) |
| Pusher delta deduplication | pending |
| WCAG 2.2 AA feed elements | pending |
| Direct signed upload (Cloudinary) | pending |
| Express 5 async error handling | done — async handlers, `ZodError` → 400, unknown → 500 |
| Mongoose 8 descending `createdAt` index | done — verified by test |
| Multer >= 2.3.0, sync `fileFilter`, Firebase token guard | partial — token guard done; multer pending |