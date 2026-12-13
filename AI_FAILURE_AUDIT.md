# AI Failure Audit

Journal of AI-generated and slide-sample defects found during Lab 6, per slides 18 and 29.

Every entry has a date and a four-part post-mortem:

1. **Prompt issued**: the natural-language request or context given to the AI
2. **Faulty AI output**: the exact invalid snippet or command
3. **Root cause**: why the model (or slide) produced it
4. **Verified manual fix**: commit hash and the test or command output proving the fix

Sections per homework:

- **(A) Defects in slide sample code**: slide 29 treats slide code as AI output. Each entry is reproduced (failing output pasted), then fixed.
- **(B) Observed AI failures in this session**: real mistakes by the assistant or Copilot while building this repo.
- **(C) Anticipated risks, not observed**: known traps that were avoided up front, so no failure was reproduced.

---

## Phase 0: Scaffold (`main`)

### (A) Defects in slide sample code

None reproduced in this phase.

### (B) Observed AI failures in this session

None observed.

### (C) Anticipated risks, not observed

#### C0-1 — `npm install typescript` resolves to an unsupported major (2026-12-13)

- **Risk**: an AI suggests `npm install -D typescript` with no version.
- **Evidence**: `npm view typescript dist-tags` shows `latest: 7.0.2`, while `npm view typescript-eslint peerDependencies` shows `typescript: '>=4.8.4 <6.1.0'`.
- **Mitigation**: TypeScript is pinned to `~6.0.3` in the root `package.json` (commit `8521c24`); `npx tsc -v` prints `Version 6.0.3`.

#### C0-2 — `npm install mongoose` resolves to 9.x (2026-12-13)

- **Risk**: the lab requires Mongoose 8, but `latest` is 9.x.
- **Evidence**: `npm view mongoose dist-tags` shows `latest: '9.13.4'` and `'8x': '8.24.13'`.
- **Mitigation**: installed as `mongoose@8`; `npm ls mongodb` shows `mongoose@8.24.13` (commit `b0a18b4`).

---

## Homework 1

### (A) Defects in slide sample code

#### A1-1 — Slide 25 uses `req.user` without declaring it on Express `Request` (2026-12-13)

1. **Prompt issued**: slide 25 sample `server/routes/media.ts`, treated as AI output per slide 29.
2. **Faulty AI output**:
   ```ts
   router.post('/sign', verifyFirebaseToken, async (req: Request, res: Response) => {
     const key = `evidence/${req.user.uid}/${Date.now()}.${mimeType.split('/')[1]}`;
   ```
   Reproduced when the auth guard assigned `req.user` before the type augmentation file existed:
   ```
   src/middleware/verifyFirebaseToken.ts:25:11 - error TS2339: Property 'user' does not exist on type 'Request<ParamsDictionary, any, any, ParsedQs, Record<string, any>>'.

   25       req.user = await verifyIdToken(token);
                 ~~~~

   Found 1 error in src/middleware/verifyFirebaseToken.ts:25
   ```
3. **Root cause**: Express's `Request` type has no `user` property. The slide code is written as if it were untyped JavaScript where middleware can attach anything; under `strict` TypeScript the property must be declared through module augmentation.
4. **Verified manual fix**: `apps/api/src/types/express.d.ts` declares `user?: AuthUser` on `Express.Request`. Route handlers also check `if (!user) throw new HttpError(401, ...)` instead of assuming it exists. After the fix `npm run typecheck` completes with no errors and `npm test -w apps/api` reports `Tests  17 passed (17)`. Commit: `b0a18b4`.

#### A1-2 — Slide 25 `Schema.parse(req.body)` returns 500, not 400, for invalid input (2026-12-13)

1. **Prompt issued**: slide 25 sample, together with Sprint 2 (slide 12): "rejects payloads exceeding 5MB or invalid MIME formats with HTTP 400".
2. **Faulty AI output**:
   ```ts
   const { mimeType, size } = SignRequestSchema.parse(req.body);
   ```
   with no error middleware that knows about `ZodError`. Reproduced by temporarily removing the `ZodError` branch from `errorHandler.ts` at commit `b0a18b4`:
   ```
    × returns 400 (not 500) for empty caption 17ms
    × returns 400 (not 500) for caption over 500 chars 5ms
    × returns 400 (not 500) for http media url 4ms
    × returns 400 (not 500) for clientRequestId not a uuid 5ms
   AssertionError: expected 500 to be 400 // Object.is equality
   Tests  4 failed | 6 passed (10)
   ```
   The server log showed `[api] unhandled error ZodError: [ ... "message": "Invalid UUID" ... ]`.
3. **Root cause**: Express 5 forwards rejected promises to the error middleware, but it does not know what a `ZodError` means; any unknown error becomes 500. The slide relies on Express 5's async support and forgets that "caught" is not the same as "classified". A client-input error reported as 500 also hides real server faults in monitoring.
4. **Verified manual fix**: `errorHandler.ts` maps `ZodError` to 400 with the issue paths. After `git restore apps/api/src/middleware/errorHandler.ts`: `Tests  17 passed (17)` and `git status --short` empty. Commit: `b0a18b4`.

### (B) Observed AI failures in this session

#### B1-1 — Wrong expected output for `git check-ignore -v` (2026-12-13)

1. **Prompt issued**: "Create `.env.example` and prove that real `.env` files are ignored by git."
2. **Faulty AI output**: the assistant gave the command
   `git check-ignore -v apps/web/.env apps/api/.env .env.example`
   with the expected result: "prints 2 lines for the two `.env` files and **no line** for `.env.example`."
   Actual output had a third line: `.gitignore:12:!.env.example     .env.example`.
3. **Root cause**: the assistant assumed `check-ignore` only lists ignored paths. With `-v`, git also reports a path whose last matching pattern is a negation (`!pattern`). The model reasoned from the common case instead of the documented `-v` behaviour, and stated the expectation without running it.
4. **Verified manual fix**: the expectation was corrected; ignore status is now proven by two checks together:
   `check-ignore -v` shows `.env` matched by `.gitignore:10:.env` and `.env.example` matched by the negation `!.env.example`, and `git status --short` lists `?? .env.example` (untracked, therefore not ignored).
   Recorded in `docs/homework-1/VERIFICATION.md`. Commit: `777953c`.

#### B1-2 — npm `overrides` instruction verified on a different npm major (2026-12-13)

1. **Prompt issued**: "Keep Mongoose 8 but move its MongoDB driver to the patched 6.22 line."
2. **Faulty AI output**: the assistant said that adding
   `"overrides": { "mongoose": { "mongodb": "~6.22.0" } }` to the root `package.json` and then running
   `npm install -w apps/api mongoose@8 zod@4 firebase-admin@14` would produce `mongodb@6.22.0 overridden`.
   On the user's machine (npm 11.20.0) the result was:
   ```
   └─┬ mongoose@8.24.13
     └── mongodb@6.20.0 invalid: "~6.22.0" from node_modules/mongoose
   npm error code ELSPROBLEMS
   ```
3. **Root cause**: the assistant verified the sequence in its own sandbox with npm 10.9.9 and presented the result as if it held for the user's npm 11.20.0. The incremental workspace install kept the driver version npm had already resolved instead of applying the override. The exact npm-internal cause was not confirmed; the failure is that the claim was verified on a different toolchain than the user's.
4. **Verified manual fix**: deleted `node_modules` and `package-lock.json`, then ran a clean `npm install`. Result: `mongoose@8.24.13` → `mongodb@6.22.0`, and `npm audit` no longer lists GHSA-77w5-j825-v4qm. A later install (`cloudinary`, `multer`) kept `mongodb@6.22.0`. Commit: `b0a18b4`.

#### B1-3 — Faulty PowerShell file search command (2026-12-13)

1. **Prompt issued**: "Find whether the type declaration file was saved in the wrong folder."
2. **Faulty AI output**:
   `Get-ChildItem -Recurse -File -Filter "express*" -Exclude *.js -Path apps, . -Depth 4 | Where-Object { $_.FullName -notmatch "node_modules" } | Select-Object FullName`
   It printed two truncated paths (`D:\01_Workspace\...\Lab6\...`) that could not be read.
3. **Root cause**: `-Path apps, .` searches `apps` twice (once directly, once inside `.`), and `Select-Object FullName` renders a table column that PowerShell truncates to the console width. The follow-up command also missed the file, which was later found nested several folders deep (`apps\api\apps\api\apps\api\src\types\express.d.ts`), beyond `-Depth 5`.
4. **Verified manual fix**: misplaced files were found by listing the stray folder directly (`Get-ChildItem apps/api/apps -Recurse -File`) and removed; the correct file was written with a PowerShell here-string. `npm run typecheck` then passed. No code change; process fix only.

### (C) Anticipated risks, not observed

#### C1-1 — Mongoose 8 cannot reach a fully patched MongoDB driver (2026-12-13)

- **Risk**: `npm audit` reports GHSA-qmhq-mh7j-xr7c (SRV validation, fixed in driver 7.8.0) and GHSA-c5cf-gf4q-92vj (OIDC, fixed in driver 7.9.0). Mongoose 8 depends on driver 6.x, so neither fix is reachable without Mongoose 9, which the lab rubric does not allow.
- **Evidence**: `npm audit` after the override lists exactly these two advisories; `npm audit fix --force` proposes `mongoose@9.13.4` (breaking change).
- **Mitigation**: driver forced to `6.22.0` (fixes GHSA-77w5-j825-v4qm). The app does not use OIDC authentication. The production connection string will use the standard `mongodb://` seed-list format instead of `mongodb+srv://`, so no SRV lookup happens. `npm audit fix --force` must not be run.

#### C1-2 — Slide 11 misdescribes the Multer advisory (2026-12-13)

- **Risk**: slide 11 calls GHSA-qvfw-j98x-7q72 a "multipart boundary DoS". The lab plan identifies it as a `limits.fileSize` bypass when `fileFilter` is asynchronous, fixed in multer 2.3.0. Following the slide's description, a developer could upgrade multer but keep an async filter.
- **Mitigation**: `multer@2.5.0`; `fileFilter` is synchronous; size limit and magic-byte checks are covered by tests (`1 MB + 1 byte → 413`, `MZ` header → 400). The vulnerable version was not installed, so the bypass was not reproduced.

#### C1-3 — Slide 25 size schema allows zero, negative, and fractional sizes (2026-12-13)

- **Risk**: `z.number().max(5 * 1024 * 1024)` accepts `0`, `-1` and `10.5`.
- **Mitigation**: `z.number().int().positive().max(...)`; tests cover zero and fractional sizes → 400. The slide schema itself was not run.

#### C1-4 — A Cloudinary signature cannot enforce the declared file size (2026-12-13)

- **Risk**: the `size` sent to `/media/sign` is client-declared; Cloudinary's signed parameters used here do not bind the byte size, so a client could upload a larger file with a valid signature.
- **Mitigation**: the signature is bound to the caller's folder (`evidence-feed/<uid>`) and one allowed format; `POST /api/v2/posts` only accepts URLs on our Cloudinary account inside the caller's own folder (tested). Remaining gap: an upload size cap would need a Cloudinary upload preset or account-level limit; documented, not implemented.

---

## Homework 2

_To be filled during homework 2._

---

## Homework 3

_To be filled during homework 3._