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

#### A1-3 — Slide 30 puts `key` inside the card instead of at the list (2026-12-13)

1. **Prompt issued**: slide 30 sample `EvidencePostCard.tsx`, treated as AI output per slide 29.
2. **Faulty AI output**:
   ```tsx
   <article className="evidence-card" key={post._id}>
   ```
   Reproduced at commit `4963375` by rendering the list without a key at the `.map()` call site (the slide's pattern), in `PostStream.tsx`:
   ```tsx
   {posts.map((post) => (
     <li>
   ```
   ```
   AssertionError: expected "error" to not be called at all, but actually been called 1 times
   Tests  2 failed | 12 passed (14)
   ```
   (the second failure in that run is A1-4, reproduced at the same time).
3. **Root cause**: React reads `key` only on the elements of the array being rendered. A `key` on an element inside a child component's own output is ignored, so the list still has no keys and React warns about it. The slide treats `key` as a prop of the card rather than of the list item.
4. **Verified manual fix**: `key={post._id}` sits on the `<li>` returned by `.map()` in `PostStream.tsx`. The test spies on `console.error` and asserts it is never called. After `git restore`: `Tests  14 passed (14)`. Commit: `4963375`.

#### A1-4 — Slides 4/7 re-subscribe to auth on every keystroke (2026-12-13)

1. **Prompt issued**: slide 4 and slide 7 describe the legacy `useEffect([user, username])` auth hook and ask for it to be fixed.
2. **Faulty AI output**: the legacy pattern, an auth listener whose dependency list includes a form field:
   ```tsx
   useEffect(() => authClient.subscribe(() => {}), [authClient, displayName]);
   ```
   Reproduced at commit `4963375` by adding it to `SignInDialog.tsx`, then typing a 10-character name in the test:
   ```
   AssertionError: expected "vi.fn()" to be called 1 times, but got 12 times
   ```
3. **Root cause**: every keystroke changes `displayName`, so React runs the effect cleanup and the effect again, tearing down and recreating the listener (1 from the app, 1 on mount, 10 from keystrokes). With Firebase this is one `onAuthStateChanged` registration per key.
4. **Verified manual fix**: a single `useAuth(client)` hook with `[client]` as its only dependency; form state lives in the dialog and never reaches the hook. The test counts subscriptions and active listeners. After `git restore`: `Tests  14 passed (14)`. Commit: `4963375`.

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

#### B1-4 — PowerShell string with `$f:` parsed as a drive variable (2026-12-13)

1. **Prompt issued**: "List the variable names in the Lab 5 `.env` files without printing their values."
2. **Faulty AI output**: `... else { "-- $f: khong co" } }`
   ```
   Variable reference is not valid. ':' was not followed by a valid variable name character. Consider using ${} to delimit the name.
   ```
3. **Root cause**: inside a double-quoted PowerShell string, `$name:` is read as a scoped variable (like `$env:PATH`). The assistant wrote Bash-style interpolation.
4. **Verified manual fix**: `"-- ${f} - khong co"`; the corrected command listed the variable names. No code change.

#### B1-5 — Wrong DevTools Network filter syntax (2026-12-13)

1. **Prompt issued**: "Show the upload requests in DevTools Network."
2. **Faulty AI output**: "Network → Filter: `cloudinary|v2`". Result: `0 / 50 requests`.
3. **Root cause**: Chrome's Network filter treats input as plain text unless it is wrapped in slashes; `cloudinary|v2` matched nothing. The regex form is `/cloudinary|v2/`.
4. **Verified manual fix**: filter `/cloudinary|v2/` showed `sign` 200, `upload` 200, `posts` 201 (`screenshots/network-direct-upload.png`).

#### B1-6 — Test relied on `URL.createObjectURL` in jsdom (2026-12-13)

1. **Prompt issued**: "Write tests for the upload form with a fake XMLHttpRequest."
2. **Faulty AI output**: the first version of `EvidenceUploadForm.test.tsx` rendered the form without stubbing object URLs. In the assistant's own run:
   ```
   TypeError: Vitest cannot read the bytes of a jsdom Blob. This is a Vitest bug, please report it with your jsdom version.
    ❯ URL.createObjectURL
    ❯ createPreviewUrl src/components/EvidenceUploadForm.tsx:18:58
   Tests  3 failed | 31 passed (34)
   ```
3. **Root cause**: the assistant assumed `URL.createObjectURL` works on jsdom `File` objects under Vitest. It does not, and the component did not guard against the throw.
4. **Verified manual fix**: the test stubs `URL.createObjectURL`/`revokeObjectURL`, and `createPreviewUrl` catches errors and returns `null` (a preview must never block an upload). Caught before delivery; `Tests  34 passed (34)` on the student's machine. Commit: `560b538`.

#### B1-7 — Wrong expected counts in verification steps (2026-12-13)

1. **Prompt issued**: "Tell me what output to expect."
2. **Faulty AI output**: "the list has exactly 17 files" (actual 16 files in `apps/web/src`), and "16 staged lines" (actual 17 for commit `a3100bc`).
3. **Root cause**: counts were stated from memory instead of being computed from the file list.
4. **Verified manual fix**: counts were rechecked against the real listing; the build hashes (`index-2iTMI-97.js`) matched between the assistant's and the student's builds, confirming identical code. No code change.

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

#### C1-5 — Cloudinary dynamic folders discourage the `folder` parameter (2026-12-13)

- **Risk**: the student's new Cloudinary account uses "Dynamic folders". Cloudinary's docs say the `folder` upload parameter should not be used in that mode; if it stopped affecting the public ID, URLs would lose `evidence-feed/<uid>/` and the API's ownership check would reject every post.
- **Evidence**: a real signed upload produced a URL that passed the ownership check (`posts` 201).
- **Mitigation**: documented as decision C9. Migration path: sign `asset_folder` and `public_id_prefix` instead of `folder`.

#### C1-6 — Slide 23 `useState(initialPosts)` (2026-12-13)

- **Risk**: state seeded from a prop ignores posts that arrive after the first render, leaving the feed empty.
- **Mitigation**: reducer with `FEED_LOADED`; regression test "shows posts that arrive after the first render". The slide hook itself was not run, so this stays in (C).

#### C1-7 — Slide 24 sends `Bearer undefined` when signed out (2026-12-13)

- **Risk**: `auth.currentUser?.getIdToken()` returns `undefined`, which becomes the header `Bearer undefined`.
- **Mitigation**: the client never sends a request without a token (`getIdToken()` returns `null`, the form shows "Sign in"), and the API guard rejects the literal `undefined` with 401 (tested). The slide component itself was not run.

---

## Homework 2

### (A) Defects in slide sample code

#### A2-1 — Slide 29 #3: `maxSteps` on `ToolLoopAgent` (2026-12-13)

1. **Prompt issued**: slide 29 hallucination #3 ("AI configures ToolLoopAgent with deprecated maxSteps parameters"), reproduced against the real AI SDK 7 types.
2. **Faulty AI output**: `maxSteps: MAX_AGENT_STEPS,` in place of `stopWhen`. Reproduced at `cc7dac3` by copying the variant into `qaAgent.ts`:
   ```
   src/agent/qaAgent.ts(27,5): error TS2353: Object literal may only specify known properties, and 'maxSteps' does not exist in type 'ToolLoopAgentSettings<never, ToolSet, Context, never>'.
   ```
3. **Root cause**: `maxSteps` belonged to older AI SDK releases; models trained on that code keep emitting it. In AI SDK 7 the loop bound is a stop condition.
4. **Verified manual fix**: `stopWhen: isStepCount(15)`; a mock-model test that always calls a tool stops at exactly 15 steps. After `git restore`: typecheck clean, `Tests  30 passed (30)`. Commit: `92a439c`.

#### A2-2 — Slide 31: `page.accessibility.snapshot()` (2026-12-13)

1. **Prompt issued**: slide 31 sample `mcp-dev-agent/tools/auditWcag.ts`.
2. **Faulty AI output**: `const snapshot = await page.accessibility.snapshot();` Reproduced at `cc7dac3`:
   ```
   src/tools/auditWcagRoute.ts(46,52): error TS2339: Property 'accessibility' does not exist on type 'Page'.
   ```
3. **Root cause**: the accessibility namespace was removed from Playwright; the slide (and models trained on older Playwright code) still use it. The slide also calls `parseA11ySnapshot`, which is never defined, and closes the browser outside `finally`.
4. **Verified manual fix**: `page.locator('body').ariaSnapshot()` plus `@axe-core/playwright` with WCAG 2.2 AA tags; browser closed in `finally`. A real-Chromium test detects `button-name` and `image-alt` on a fixture page. Commit: `92a439c` (tool), `cc7dac3` (browser context fix, see B2-1).

### (B) Observed AI failures in this session

#### B2-1 — axe-core page created without a browser context (2026-12-13)

1. **Prompt issued**: "Implement audit_wcag_route with Playwright and axe-core."
2. **Faulty AI output**: `const page = await browser.newPage();` followed by `new AxeBuilder({ page }).analyze()`. Live run on the student's machine:
   ```
   audit_wcag_route failed: Please use browser.newContext()
    Please check out https://github.com/dequelabs/axe-core-npm/blob/develop/packages/playwright/error-handling.md
   ```
3. **Root cause**: `@axe-core/playwright` needs a page created from an explicit `BrowserContext`. The assistant's tests only covered URL validation, because its sandbox had no Chromium, so the browser path was never exercised before delivery.
4. **Verified manual fix**: `browser.newContext()` then `context.newPage()`, plus `auditWcagRoute.live.test.ts`, which serves a fixture page and runs the real browser (skipped only where Chromium is not installed). Student's machine: `Tests  30 passed (30)`. Commit: `cc7dac3`.

### (C) Anticipated risks, not observed

#### C2-1 — Slide 26 `check_env_leaks` is a stub with `catch (err: any)` (2026-12-13)

- **Risk**: the slide tool returns "Clean" without scanning, and `err: any` violates the rubric's zero-`any` rule.
- **Mitigation**: `scan_env_secrets` really scans (5 rules + un-ignored `.env`) and is tested with planted secrets; ESLint `no-explicit-any` is an error. The slide code itself was not run.

#### C2-2 — Approval key that does not match the tool name (2026-12-13)

- **Risk**: slide 27 uses `toolApproval: { applyPatch: 'user-approval' }`; if the tool is registered as `propose_a11y_patch`, the gate never triggers and patches run unapproved.
- **Mitigation**: one constant name; `createQaAgent` throws if the tool set has no `propose_a11y_patch`; tests prove the call pauses for approval and runs only when approved.

#### C2-3 — Slide 27 model id needs an AI Gateway key (2026-12-13)

- **Risk**: `'anthropic/claude-3-5-sonnet-20241022'` as a plain string routes through the Vercel AI Gateway and names a retired model.
- **Mitigation**: `@ai-sdk/google` with the model from `QA_AGENT_MODEL`. Not run against the slide string.

#### C2-4 — Text-based JSX rewrite in `propose_a11y_patch` (2026-12-13)

- **Risk**: the patch tool rewrites clickable `<div>` with a small tag scanner, not a full TSX parser; unusual JSX (conditional tags, spread props) may produce a wrong diff.
- **Mitigation**: the tool never edits source; every patch needs human approval and `git apply --check`; the generated patch is covered by a `git apply` test.

---

## Homework 3

### (A) Defects in slide sample code

None reproduced. The slide 32 issues were avoided up front and are listed under (C).

### (B) Observed AI failures in this session

#### B3-1 — AI-written `aria-label` hides the visible text of the Verify button (2026-12-24)

1. **Prompt issued**: homework 1, "Build the evidence post card with Like and Verify toggle buttons, accessible to screen readers."
2. **Faulty AI output**: the assistant added a descriptive label that does not contain the visible text:
   ```tsx
   aria-label={`${verifiedByMe ? 'Remove your verification' : 'Verify evidence'} (${verifyCount} verified)`}
   >
     {verifiedByMe ? 'Verified' : 'Verify'} · {verifyCount}
   ```
   Playwright + axe at `9079260`:
   ```
   ✘  1 [chromium] › specs\feed.spec.ts:34:3 › evidence feed › has no serious or critical WCAG violations (3.5s)
   +   "label-content-name-mismatch: Elements must have their visible text as part of their accessible name",
     1 failed
     6 passed (11.5s)
   ```
3. **Root cause**: models treat "add an `aria-label`" as a default accessibility improvement. Here it replaced the visible text "Verify" with a different accessible name, which breaks WCAG 2.5.3 (Label in Name): a voice-control user who says "click Verify" cannot reach the button. The homework 1 Lighthouse runs scored 100 and did not flag it, so the defect stayed hidden until axe ran in E2E.
4. **Verified manual fix**: removed the `aria-label`; the visible text `Verify (0)` / `Verified (2)` is the name and `aria-pressed` carries the state. Unit tests now query those names. Web `Tests  68 passed (68)`; E2E `7 passed (11.1s)`. Commit: `3d65b3b`.

#### B3-2 — `npm install -w tests/e2e -D …` did not record the dependencies (2026-12-24)

1. **Prompt issued**: "Add the Playwright E2E workspace with axe-core."
2. **Faulty AI output**: after adding `tests/e2e` to the root `workspaces`, the assistant gave
   `npm install -w tests/e2e -D @playwright/test@1.66 @axe-core/playwright@4 @types/node@22`. It printed `found 0 vulnerabilities` but wrote no `devDependencies` and left `node_modules/@axe-core` empty:
   ```
   specs/helpers.ts:1:24 - error TS2307: Cannot find module '@axe-core/playwright' or its corresponding type declarations.
   Error: Cannot find package '@axe-core/playwright' imported from ...\tests\e2e\specs\helpers.ts
   Error: No tests found
   ```
   The same command had already failed this way in an earlier session, and the assistant reissued it anyway.
3. **Root cause**: the install targeted a workspace that was only just added to the root `package.json`; npm did not save to it. Exact npm behaviour not investigated. The process failure is the assistant repeating a command whose earlier failure was known.
4. **Verified manual fix**: the three dev dependencies were written into `tests/e2e/package.json` with `~` ranges (`~4.14.1`, `~1.66.0`, `~22.20.8`), then a plain `npm install`. `Test-Path node_modules\@axe-core\playwright` → `True`; e2e typecheck clean. Commit: `9079260`. Commit `1387e21` was pushed before this check and is red for this reason, not for WCAG.

#### B3-3 — Browser install did not provide the headless shell Playwright needs (2026-12-24)

1. **Prompt issued**: "Install the browser for the E2E suite."
2. **Faulty AI output**: `npx playwright install chromium`. The suite then failed in every test:
   ```
   Error: browserType.launch: Executable doesn't exist at C:\Users\bbaoh\AppData\Local\ms-playwright\chromium_headless_shell-1260\chrome-headless-shell-win64\chrome-headless-shell.exe
     7 failed
   ```
3. **Root cause**: not confirmed. The install output was not captured, and the same error remained after a second instruction (`npm exec -w tests/e2e -- playwright install chromium`) whose output was not captured either. Playwright 1.66.1 needs revision 1260 of both Chrome for Testing and Chrome Headless Shell; the machine still had revision 1259 from homework 2.
4. **Verified manual fix**: `npx playwright install chromium chromium-headless-shell` downloaded both:
   ```
   Chrome for Testing 161.0.8219.4 (playwright chromium v1260) downloaded to ...\ms-playwright\chromium-1260
   Chrome Headless Shell 161.0.8219.4 (playwright chromium-headless-shell v1260) downloaded to ...\ms-playwright\chromium_headless_shell-1260
   ```
   The CI workflow installs both explicitly. CI runs 51411702311, 51413087404 and 51415887748 succeeded. Commit: `dd98891`.

#### B3-4 — CORS allow-list rejects the headers that Sentry tracing adds (2026-12-24)

1. **Prompt issued**: commit 7, "Add Sentry browser tracing with trace propagation to our API", then commit 8, "Add a CORS allow-list for the deployed web origin."
2. **Faulty AI output**: `tracePropagationTargets` included the API origin, while the CORS middleware allowed only two request headers:
   ```ts
   res.setHeader('Access-Control-Allow-Headers', 'Authorization,Content-Type');
   ```
   On production, every API call failed at preflight:
   ```
   Access to fetch at 'https://lab06-api.onrender.com/api/v2/posts' from origin 'https://lab06-web-application-edxi.vercel.app' has been blocked by CORS policy: Request header field sentry-trace is not allowed by Access-Control-Allow-Headers in preflight response.
   ```
   The page showed "Could not load the feed: Failed to fetch (lab06-api.onrender.com)".
3. **Root cause**: the two features were written and tested separately. Sentry adds `sentry-trace` and `baggage` only when a DSN is set, and the E2E build sets `VITE_SENTRY_DSN` to empty, so no test ever sent those headers to the API. The CORS unit test checked only `authorization,content-type`.
4. **Verified manual fix**: `sentry-trace` and `baggage` added to the allowed headers, plus a preflight test that requests exactly those headers. API `Tests  46 passed (46)`. After the Render redeploy, the production feed loaded and a post was created with a clean console (`docs/homework-3/screenshots/production-feed-post.png`). Commit: `7008e5e`.

### (C) Anticipated risks, not observed

The slide 32 sample was not run; each risk below was avoided in the design (`docs/homework-3/TASK_DECOMPOSITION.md`, conflicts C1–C5).

#### C3-1 — Slide 32 CI uses Node 20 (2026-12-24)

- **Risk**: Node 20 is end-of-life, and Firebase 13 requires Node >= 24.12, so `npm ci` or the build can fail in CI.
- **Mitigation**: CI uses Node 26, the same major as local development.

#### C3-2 — Slide 32 CI runs Playwright without a running app (2026-12-24)

- **Risk**: `npx playwright test` with nothing listening on the base URL fails every test.
- **Mitigation**: `webServer` in `playwright.config.ts` builds the web app and serves it with `vite preview`; API calls are mocked with `page.route`, so CI needs no secrets.

#### C3-3 — Slide 32 sends trace headers to a domain this project does not own (2026-12-24)

- **Risk**: `tracePropagationTargets: [/api\.s3t-lab6\.uit\.edu\.vn/]` would attach `sentry-trace` and `baggage` headers to a third-party host and never to our API.
- **Mitigation**: targets are `localhost` and the origin of `VITE_API_BASE_URL`; covered by `observability.test.tsx`.

#### C3-4 — Slide 32 manual Web Vitals and 100 % sampling (2026-12-24)

- **Risk**: `Sentry.setMeasurement` outside an active span records nothing, and duplicates what `browserTracingIntegration` already measures; `tracesSampleRate: 1.0` uses up the free quota under heavy traffic.
- **Mitigation**: built-in browser tracing only; sample rate from `VITE_SENTRY_TRACES_SAMPLE_RATE`, default 0.2.

#### C3-5 — Real club names in sample data (2026-12-24)

- **Risk**: invented results attributed to a real club would be misinformation.
- **Mitigation**: Man Dan FC and every opponent are fictional; the page and the fixtures say "Fictional sample fixtures", checked by a unit test and E2E.

---

## Bonus

### (B) Observed AI failures in this session

#### B-A1-1 — Double-submit guard relied on React state only (2026-12-24)

1. **Prompt issued**: homework 1, build the evidence upload form with an optimistic post. Found during bonus A1 (slide 36, "Double-Submit Races").
2. **Faulty AI output**: the only guard was state, used to disable the button:
   ```ts
   const busy = phase !== 'idle';
   ```
   Two submits in one tick sent two requests. With the new guard removed, the test fails:
   ```
   × two submits in the same tick send one request 329ms
   AssertionError: expected [ Array(2) ] to have a length of 1 but got 2
   ```
3. **Root cause**: a state update is visible only after the next render, so both submits read `phase === 'idle'`. Each submit also created its own `clientRequestId`, so the unique index on the server could not catch it.
4. **Verified fix**: `submittingRef` is checked and set before the first `await`. Test `two submits in the same tick send one request` in `offlineFlow.test.tsx`. Commit: `96ca438`.

#### B-A1-2 — Queued post sent twice after a reload (2026-12-24)

1. **Prompt issued**: bonus A1, restore the offline queue after a reload and flush it on `online` or sign-in.
2. **Faulty AI output**: `useSubmissionQueue` checked the in-flight set, then awaited the token, then claimed the item:
   ```ts
   if (!store || inFlight.current.has(item.clientRequestId)) return;
   const token = await authClient.getIdToken();
   if (!token) return; // Signed out: keep it queued until the user signs in again.

   inFlight.current.add(item.clientRequestId);
   ```
   ```
   AssertionError: expected [ 'req-1', 'req-1', 'req-2' ] to deeply equal [ 'req-1', 'req-2' ]
   ```
3. **Root cause**: check and claim were separated by an `await`, the same mistake as B-A1-1. The flush on mount and the flush on sign-in run together, so both passed the check. The server would have returned the same post, but the image would have been uploaded to Cloudinary twice. The 77 existing tests passed because none mounted the queue with a waiting offline post and a signed-in user.
4. **Verified fix**: claim before the first `await`, then read the item from the store again. Test `sends each queued post once when mounted with a signed-in user`. Commit: `8ac1b8b`.

#### B-A1-3 — One user's queued post sent from another user's account (2026-12-24)

1. **Prompt issued**: same as B-A1-2.
2. **Faulty AI output**: `QueuedSubmission` stored `username` but no `uid`, and the queue used the token of whoever was signed in. With a post queued by Alice and Bob signed in:
   ```
   AssertionError: expected "sendSubmission" to not be called at all, but actually been called 2 times
   ```
3. **Root cause**: the queue was designed for one user per device. The API takes the author from the token, so Alice's post would have been published as Bob's.
4. **Verified fix**: the author's `uid` is stored and compared before and after the token is read; Retry by another user shows "Sign in as Alice to send this post." Test `never sends one user's queued post from another user's account`. Commit: `8ac1b8b`.

#### B-A1-4 — Card stuck on "Posting…" when IndexedDB rejects the write (2026-12-24)

1. **Prompt issued**: bonus A1, keep a post in IndexedDB when the network fails.
2. **Faulty AI output**: `await store.put({ … })` ran inside the `catch` block with no error handling. With `put` rejecting with `QuotaExceededError`, the "Not posted" card never appeared:
   ```
   TestingLibraryElementError: Unable to find an element with the text: Not posted.
   ```
3. **Root cause**: storage was assumed never to fail. The rejection skipped both the `OPTIMISTIC_QUEUED` and the `OPTIMISTIC_FAILED` dispatch, which is the "Ghost Rollback" of slide 36.
4. **Verified fix**: a failed write marks the card as failed and leaves the form filled in. Test `shows "Not posted" and keeps the form when the device cannot store an offline post`. Commit: `8ac1b8b`.

#### B-A1-5 — Unsent card hidden when the feed cannot be loaded (2026-12-24)

1. **Prompt issued**: bonus A1, keep unsent posts visible with "Pending sync" or "Not posted". Found in the manual test, with the API not running.
2. **Faulty AI output**: the whole stream, including pending cards, was rendered only after a successful load:
   ```tsx
   {feed.status === 'ready' && (
   ```
   The page showed "Could not load the feed: Request failed with status 502" and no card, although the form said the post was saved on the device.
3. **Root cause**: the condition was written in homework 1 for server posts only and was not revisited when device-local cards were added.
4. **Verified fix**: the stream is shown whenever there are posts or pending cards. Test `shows a waiting card even when the feed cannot be loaded` failed before the fix and passes after it. Commit: `68e42e3`.

#### B-A1-6 — "You are offline" stayed after the post was sent (2026-12-24)

1. **Prompt issued**: same as B-A1-5. Found in the manual test.
2. **Faulty AI output**: the form set the message when a post was queued and cleared it only on the next submit. The page showed "You are offline. The post is saved on this device and will be sent when you are back online." above a post that was already saved (`posts` 201).
3. **Root cause**: the queue hook, not the form, sends the post, and nothing told the form that its message was out of date.
4. **Verified fix**: the form clears the message on the window `online` event. Test `clears the offline message when the browser is back online` failed before the fix and passes after it. Commit: `68e42e3`.

#### B-A3-1 — Default Gemini model does not exist on the v1 API (2026-12-25)

1. **Prompt issued**: bonus A3, review a pull request through the Gemini Interactions API.
2. **Faulty AI output**: `const model = env['QA_AGENT_MODEL'] || 'gemini-flash-latest';`
3. **Root cause**: the model name was copied from the homework 2 agent, whose SDK calls `v1beta`. `@google/genai` 3.12 calls `v1`, which answered `404 Model 'gemini-flash-latest' not found`. All tests use a mock model, so none could see it; the first real pull request did.
4. **Verified fix**: `gemini-3.8-flash`, which the Interactions API documentation lists. The next workflow run posted a summary written by that model. Commit: `50825eb`.

#### B-A4-1 — Planned CSP used an invalid wildcard (2026-12-24)

1. **Prompt issued**: write the bonus plan; allow Pusher in the web Content-Security-Policy.
2. **Faulty AI output**: the plan listed `wss://ws-*.pusher.com` and `https://sockjs-*.pusher.com`.
3. **Root cause**: glob syntax was assumed. In CSP a wildcard may only be the whole leftmost label (`*.pusher.com`), so a browser ignores such a source and would block the realtime connection.
4. **Verified fix**: found in review, before the policy was written; `wss://*.pusher.com` is used. With the policy enforced and the real configuration, Chromium reported `pusher: ws-ap1.pusher.com subscribed` and `violations: 0`. Commit: `b3857f0`.

#### B-A4-2 — "Source" link smaller than the 44 px target (2026-12-24)

1. **Prompt issued**: homework 1, build the case timeline with a source link per story. Found during bonus A4.
2. **Faulty AI output**: a plain inline `<a>`, although buttons and navigation links had a 44 px minimum:
   ```
   +   "A \"Source\" 48x21",
   ```
3. **Root cause**: the link exists only after a story is opened, and no earlier check measured target sizes in that state.
4. **Verified fix**: minimum size for links in the story panel, and a test that opens a story first. Commit: `6aa00e5`.

#### B-C-1 — "Pause" could start the reel (2026-12-25)

1. **Prompt issued**: "giờ hoàn thiện sản phẩm" (finish the product); the agent added the reels page.
2. **Faulty AI output**: `if (video.paused) video.play()...; else video.pause();`, with the button below the clip.
3. **Root cause**: scrolling to the button moved the clip out of view, which paused it. The click then saw a paused video and started it. The browser test passed alone, failed once in the full run, and then failed 6 of 8 repeats even after the click handler was corrected, because the button position was the other half of the problem.
4. **Verified fix**: the click follows the label, and the button sits on the clip. `ReelPlayer.test.tsx` was red before (`expected "play" to not be called at all, but actually been called 1 times`); the two reel browser tests passed 20 of 20 repeats. Commit: `3d8e01f`.

#### B-C-2 — LCP measured the browser start, not the page (2026-12-25)

1. **Prompt issued**: same as B-C-1; the agent added `measure_web_vitals`.
2. **Faulty AI output**: `TypeError: The page reported no Largest Contentful Paint`.
3. **Root cause**: the first paint of a freshly started headless Chromium came after 1084 ms, against 28 ms for a second page, so the value was read too early and would have been wrong.
4. **Verified fix**: a throwaway page is painted first, and the tool waits for the LCP entry. `measureWebVitals.live.test.ts` covers a slow and a fast page. Commit: `7411864`.
