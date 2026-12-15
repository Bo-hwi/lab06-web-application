# Exercise 2 - Verification

Only output run on the student's machine (Windows, PowerShell 5.1, Node 26.12.1, npm 11.20.0) and pasted, or captured
as a screenshot, is recorded here. Anything else is `NOT RUN` with a reason.

Final code commit: `5692a3d`, branch `exercise/2`. Runs on 2026-12-14 and 2026-12-15.

## Automated checks (final state)

| Check | Command / action | Actual result (pasted) | AC |
|-------|------------------|------------------------|----|
| API tests | `npm test` (api workspace) | `Test Files  5 passed (5)`, `Tests  50 passed (50)` | AC-02 - AC-09 |
| Web tests | `npm test` (web workspace) | `Test Files  13 passed (13)`, `Tests  61 passed (61)`; no `stderr` lines | AC-10 - AC-12 |
| Web typecheck + build | `npm run build -w apps/web` (`tsc --noEmit && vite build`) | `✓ 144 modules transformed` · `dist/assets/index-BVJkQHue.js  497.31 kB` · `✓ built in 641ms` | AC-13 |
| Secret value not in bundle | First 6 characters of `CLOUDINARY_API_SECRET` from `apps/api/.env` searched in `apps/web/dist/assets/*.js` (value never printed) | no file path printed, then `secret-scan-done` | AC-13 |
| Secret names not in bundle | `Select-String … -Pattern 'api_secret\|CLOUDINARY_API_SECRET'` on the same files | no file path printed, then `name-scan-done` | AC-13 |
| GridFS gone | `git grep -n gridfs -- apps packages` | no matches, `gridfs-exit=1` | AC-01 |
| Driver pin | `npm ls mongodb` | `mongoose@8.24.13` -> `mongodb@6.22.0`; `mongodb-memory-server-core@12.0.0` -> `mongodb@7.10.0` | AC-02 |
| Multer version | `npm ls multer` | `multer@2.5.0` | AC-09 |
| Known advisories | `npm audit` | `2 critical severity vulnerabilities`: GHSA-qmhq-mh7j-xr7c (SRV validation) and GHSA-c5cf-gf4q-92vj (OIDC ENVIRONMENT), both in the MongoDB driver | see audit C-E2-6 |
| Typecheck (both workspaces) | `npm run typecheck` (step 7 pre-commit, code at `5692a3d`) | `@lab06/api` `tsc -p tsconfig.json` and `@lab06/web` `tsc --noEmit` complete with no errors | AC-02 |
| Lint | `npm run lint` (same run) | `eslint . --max-warnings=0` completes with no output | AC-02 |

Mongoose 8.24.13 declares `mongodb: "~6.20.0"`; `6.22.0` is outside that range, so the root `overrides` entry is what
selects it (npm 11 does not print the word `overridden` here).


## Test count per step

| Step | Commit | API (pasted) | Web (pasted) |
|------|--------|--------------|--------------|
| 3 | `26c6427` | `Test Files 2 passed (2)`, `Tests 11 passed (11)` (7 with in-memory MongoDB) | `58 passed (58)` |
| 4 | `2ef8377` | `Test Files 4 passed (4)`, `Tests 39 passed (39)` | `58 passed (58)` |
| 5 | `943996a` | `Test Files 5 passed (5)`, `Tests 50 passed (50)` | `58 passed (58)` |
| 6 | `5692a3d` | `Test Files 5 passed (5)`, `Tests 50 passed (50)` | `Test Files 13 passed (13)`, `Tests 61 passed (61)` |

## Ex 1.1 evidence (ADR-001)

| Command | Output (pasted) |
|---------|-----------------|
| `npm view gridfs-stream version deprecated time.modified` | `version = '1.1.1'` · `deprecated = 'This project has been sunset. Please migrate to an alternative.'` · `time.modified = '2025-08-12T22:48:10.120Z'` |
| `npm view gridfs-stream time --json` (last entries) | `"1.1.0": "2015-02-26T20:44:33.520Z"`, `"1.1.1": "2015-04-03T09:14:28.565Z"` |
| `npm view multer-gridfs-storage version time.modified peerDependencies` | `version = '6.2.3'` · `time.modified = '2026-11-03T19:38:08.101Z'` · `peerDependencies = { multer: '^2.2.0', mongodb: '^7.5.0', '@types/multer': '^2.2.0' }` |

## Legacy reproductions (red, then deleted)

Reconstructed from the slide descriptions, run from uncommitted scratch files, deleted afterwards (`git status --short`
showed no scratch file).

| ID | Legacy defect | Scratch file | Output (pasted) | Fixed in |
|----|---------------|--------------|-----------------|----------|
| L2 | `Model.find({}, callback)` | `apps/api/legacy-mongoose.mjs` | `L2 Model.find(filter, callback) -> MongooseError: Model.find() no longer accepts a callback` | `26c6427` |
| L3a | Legacy flags through Mongoose 8 | same | `(node:15516) [MONGODB DRIVER] Warning: useNewUrlParser is a deprecated option …` and the same for `useUnifiedTopology`; then `L3a mongoose.connect with legacy flags -> MongooseServerSelectionError: connect ECONNREFUSED 127.0.0.1:1` (network error: the options were accepted) | `26c6427` (`connectDb(uri)` has no options) |
| L3b | Legacy flags on the newest driver | same | `L3b new MongoClient with legacy flags -> MongoParseError: options usenewurlparser, useunifiedtopology are not supported` | `26c6427` |
| L4 | try/catch in every route | covered by test, no scratch | `test/app.test.ts` "turns a rejected promise in an async route into a 500 JSON response" passes | `26c6427` |
| L6 | Signing route with no auth guard | `apps/api/test/__legacy_unguarded_sign.test.ts` | `AssertionError: expected 200 to be 401` · `Tests 1 failed (1)` | `2ef8377` |
| L5 | Avatar filter trusts the file name, no size limit, no magic bytes | `apps/api/test/__legacy_avatar.test.ts` | `AssertionError: MZ file named .png: expected 200 to be 400` · `AssertionError: 6 MB file: expected 200 to be 413` · `Tests 1 failed (1)` | `943996a` |
| L7 | API secret in the client | covered by bundle scan | `secret-scan-done` / `name-scan-done` with no match | `2ef8377`, `5692a3d` |

Script versions line: `mongoose 8.24.13, driver used by mongoose 6.22.0, standalone driver 7.10.0`.

L5 shows the legacy pattern described on slide 11 (trusted extension, no limit). It does **not** reproduce
GHSA-qvfw-j98x-7q72 itself (the async `fileFilter` bypass on multer < 2.3.0); that advisory is mitigated by multer
2.5.0 with a synchronous `fileFilter` (audit C-E2-1).

## Browser evidence (live upload, 2026-12-14)

`npm run dev:memory -w apps/api` and `npm run dev -w apps/web`, signed in, DevTools Network with Fetch/XHR filter,
one image posted.

| Check | Actual result | Evidence | AC |
|-------|---------------|----------|----|
| Sign request | `sign` 200, type `fetch`, initiator `media.ts:21`, 247 ms | `screenshots/sprint2-network-feed.png` | AC-05, AC-07 |
| Direct upload | `upload` 200, type `xhr`, initiator `cloudinaryUpload.ts:48`, 1.72 s | same | AC-11 |
| Save post | `posts` 201, type `fetch`, initiator `posts.ts:27` | same | AC-08 |
| UI | Status "Evidence posted."; the new card appears first in "Evidence posts" | same | AC-11 |
| Request URL host | **NOT CAPTURED**: the Headers panel of the `upload` row (showing `https://api.cloudinary.com/v1_1/…/image/upload`) was not screenshotted. The host is set in `apps/web/src/lib/cloudinaryUpload.ts` and asserted in `test/EvidenceUploadForm.test.tsx` | - | AC-11 |

The real Cloudinary account accepted the server-issued signature (200 on `upload`), which the mocked tests alone cannot
show. The caption of the demo post is not visible in the screenshot; the post lived only in the in-memory database.

## Not run

| Item | Reason |
|------|--------|
| Headers screenshot of the Cloudinary request | Not captured (see above) |
| Live 401 in the browser | Covered by `test/EvidenceUploadForm.test.tsx` and `apps/api/test/media-sign.test.ts`; not triggered manually |
| Avatar upload from the UI | The UI has no avatar control in this exercise; the route is covered by `apps/api/test/avatar.test.ts` |
| Atlas connection | TLS issue since Lab 5; tests and demo use `mongodb-memory-server` (TASK_DECOMPOSITION C13) |

## Sprint 2 checklist (slide 12)

| Slide 12 criterion | Status | Evidence |
|--------------------|--------|----------|
| `POST /api/v2/media/sign` behind Firebase Bearer auth (401 before 400) | Done | `apps/api/test/media-sign.test.ts`; L6 |
| Zod validation: jpeg/png/webp, <= 5 MB | Done | 8 rejected cases + exact 5 MB accepted |
| Short-lived signed upload, secret only on the server | Done (Cloudinary `timestamp` signature, TASK_DECOMPOSITION C2) | signature recomputed in test; bundle scan |
| `ImageUpload` with native FormData + XMLHttpRequest progress | Done | `test/EvidenceUploadForm.test.tsx`; screenshot |
| 6 MB file blocked before the network | Done | test "blocks a 6 MB image before any network request" |
| Post saved with the CDN URL | Done | `posts` 201; `apps/api/test/posts.db.test.ts` |
| Zero bundle leaks | Done | `secret-scan-done`, `name-scan-done` |
