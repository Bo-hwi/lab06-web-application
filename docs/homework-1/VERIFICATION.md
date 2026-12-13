# Homework 1 — Verification

Only output that was actually run and pasted is recorded here. Anything else is `NOT RUN` with a reason.

## Results

| Check | Command / action | Actual result (pasted) | AC |
|-------|------------------|------------------------|----|
| Real `.env` files are ignored | `git check-ignore -v apps/web/.env apps/api/.env .env.example` | `.gitignore:10:.env      apps/web/.env`<br>`.gitignore:10:.env      apps/api/.env`<br>`.gitignore:12:!.env.example     .env.example` | AC-14 |
| `.env.example` is committable | `git status --short` | `?? .env.example` (listed as untracked, not ignored) | AC-14 |
| Mongoose 8 with patched driver line | `npm ls multer cloudinary mongodb` | `mongoose@8.24.13` → `mongodb@6.22.0`; `multer@2.5.0`; `cloudinary@2.11.0` | AC-12, AC-15 |
| Remaining advisories | `npm audit` | 2 critical, both MongoDB driver: GHSA-qmhq-mh7j-xr7c, GHSA-c5cf-gf4q-92vj (accepted risk, audit C1-1). No multer advisory. | AC-12 |
| Strict typecheck | `npm run typecheck` | `@lab06/api` and `@lab06/web` complete with no errors | AC-02 |
| Lint (incl. `no-explicit-any`) | `npm run lint` | `eslint . --max-warnings=0` completes with no output | AC-02 |
| API tests | `npm test -w apps/api` | `✓ test/avatar.test.ts (9 tests)`<br>`✓ test/auth-and-validation.test.ts (13 tests)`<br>`✓ test/media-sign.test.ts (10 tests)`<br>`✓ test/posts.db.test.ts (7 tests)`<br>`Test Files  4 passed (4)`<br>`Tests  39 passed (39)` | AC-04, AC-05, AC-06, AC-10, AC-12, AC-15 |
| `ZodError` is mapped to 400 | Temporarily removed the `ZodError` branch, ran tests, then `git restore` | Without the branch: `Tests  4 failed \| 6 passed (10)`, `AssertionError: expected 500 to be 400`. After restore: `Tests  17 passed (17)` | AC-05 |
| Ownership check is enforced | Ran the old 409 test after adding the `mediaUrl` ownership check | `Tests  1 failed \| 16 passed (17)`: Bob reusing Alice's media URL is now rejected with 400 before the 409 check | AC-06 |

The third `check-ignore` line matches the negation pattern `!.env.example`, which means the template is explicitly **not** ignored.

### What the 39 API tests cover

| AC | Test |
|----|------|
| AC-04 | 401 with no header, with `Bearer undefined`, with a forged token, on verify, on sign, and on avatar upload |
| AC-05 | 400 (not 500) for empty caption, caption > 500, `http:` URL, non-UUID `clientRequestId`, malformed JSON, invalid post id |
| AC-06 | Sign: 400 for gif/svg, size > 5 MB, zero or fractional size, missing fields; 200 at exactly 5 MB; signature recomputed independently with SHA-1 over sorted params; folder is `evidence-feed/<uid>`; no secret and no `ttl` in the response. Posts: 400 when `mediaUrl` is another host, another Cloudinary account, or another user's folder |
| AC-10 | Same `clientRequestId` twice → 201 then 200 with the same `_id`; another user reusing it → 409 |
| AC-12 | Avatar: real PNG/JPEG/WebP accepted; `MZ` executable named `.png` → 400; JPEG bytes declared as PNG → 400; `text/plain` rejected in the sync `fileFilter` → 400; 1 MB + 1 byte → 413 `LIMIT_FILE_SIZE`; no file → 400; the upload function is never called for rejected files |
| AC-15 | `createdAt: -1` index and unique `clientRequestId` index exist; GET returns newest first |

## Not run yet

| AC | Reason |
|----|--------|
| AC-01, AC-03, AC-07 – AC-09, AC-11, AC-13 | Web features not implemented yet (commits 4–6) |
| AC-14 bundle scan | Web bundle has no env usage yet; run after commit 5 |
| Real Firebase token and real Cloudinary upload against the running API | Needs real credentials in `apps/api/.env`; planned for the commit 7 demo |

## Rubric checklist (slide 33)

| Rubric item | Status |
|-------------|--------|
| Strict TypeScript mode with Zod runtime validation | partial — API bodies validated with Zod; client pending |
| React 19 `createRoot`, no `ReactDOM.render` | done (scaffold, `8521c24`) |
| Pusher delta deduplication | pending |
| WCAG 2.2 AA feed elements | pending |
| Direct signed upload (Cloudinary) | partial — signing endpoint done; browser upload pending |
| Express 5 async error handling | done — `ZodError` → 400, `MulterError` → 400/413, unknown → 500 |
| Mongoose 8 descending `createdAt` index | done — verified by test |
| Multer >= 2.3.0, sync `fileFilter`, Firebase token guard | done — `multer@2.5.0`, sync filter, magic bytes, token guard |