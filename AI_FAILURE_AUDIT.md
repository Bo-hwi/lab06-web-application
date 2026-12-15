# AI Failure Audit

Journal of AI-generated and slide-sample defects found during Lab 6, per slides 18 and 29.

Every entry has a date and a four-part post-mortem:

1. **Prompt issued**: the natural-language request or context given to the AI
2. **Faulty AI output**: the exact invalid snippet or command
3. **Root cause**: why the model (or slide) produced it
4. **Verified manual fix**: commit hash and the test or command output proving the fix

Sections per homework or exercise:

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
- **Mitigation**: Mongoose is installed as `mongoose@8` in homework 1; the pin is documented in `AGENTS.md`.

---

## Exercise 1

Branch `exercise/1` (Ex 0.1, Ex 0.2, Sprint 1). All entries dated 2026-12-14. Output in this section was pasted from the
student's machine (Node 26.12.1) unless marked as seen in the assistant's sandbox. Homework entries live on
`homework/*` branches and are referenced as "`homework/1` A1-4 (`badcc44`)", because they are not on this branch.

### (A) Defects in slide sample code

Legacy snippets are reconstructed from slide 7/8 descriptions (the legacy PDF is not provided), run in an uncommitted
scratch file, then deleted. Full outputs: `docs/exercise-1/VERIFICATION.md`.

#### A-E1-1 — Legacy `ReactDOM.render` (slides 4, 7; legacy p.18)

1. **Prompt issued**: slide 7, "Purge ReactDOM.render … replace with createRoot".
2. **Faulty output**: `ReactDOM.render(<App />, document.getElementById('root'));`
3. **Root cause**: React 19 removed the legacy root API; code trained on pre-18 examples still emits it. `tsc` output:
   `error TS2339: Property 'render' does not exist on type 'typeof import(".../@types/react-dom/index")'.`
4. **Verified manual fix**: `createRoot(container).render(<StrictMode>…)` with a null guard; `test/main.test.tsx`
   checks the mount and the missing-`#root` error. Commit `3833879`.

#### A-E1-2 — `postDat` typo (slide 8; legacy p.27)

1. **Prompt issued**: slide 8, "Eliminate the unhandled postDat typo".
2. **Faulty output**: `await fetch('/api/v2/posts', { method: 'POST', body: postDat });`
3. **Root cause**: in plain JavaScript an undeclared name is only a runtime `ReferenceError`. Under strict TS:
   `error TS2552: Cannot find name 'postDat'. Did you mean 'postData'?`
4. **Verified manual fix**: the web app is TypeScript strict; `npm run typecheck` is a required check. Commit `3833879`.

#### A-E1-3 — Auth listener re-subscribes on every keystroke (slide 7; legacy p.5)

Same defect as `homework/1` A1-4 (`badcc44`), reproduced again for the modular Firebase client of this branch.

1. **Prompt issued**: slide 7, "Remediate useEffect([user, username])".
2. **Faulty output**: `useEffect(() => client.subscribe(() => {}), [client, username]);`
3. **Root cause**: a form field in the dependency list makes React clean up and re-run the effect per keystroke.
   Typing 10 characters: `AssertionError: expected "vi.fn()" to be called 1 times, but got 11 times`.
4. **Verified manual fix**: `useAuth(client)` depends on `[client]` only, and the client is created once in
   `main.tsx`. `test/useAuth.test.tsx` asserts 1 subscription and 0 listeners after unmount. Commit `e09ec3f`.

#### A-E1-4 — Firebase v8 namespaced import (slides 4, 7)

1. **Prompt issued**: slide 7, "Upgrade legacy namespaced Firebase v8 library to … Modular SDK".
2. **Faulty output**: `import firebase from 'firebase/app'; firebase.initializeApp({…}); firebase.auth();`
3. **Root cause**: the v8 namespace API was removed from `firebase` 9+. On `firebase@13.5.0` the default import still
   type-checks, but `auth` is gone: `error TS2339: Property 'auth' does not exist on type 'typeof import(".../firebase/app/dist/app/index")'.`
   (The plan predicted "no default export"; the real failure is the missing namespace member.)
4. **Verified manual fix**: named imports from `firebase/app` and `firebase/auth` in `src/lib/firebase.ts`. Commit `e09ec3f`.

#### A-E1-5 — Node `form-data` in browser code (slides 4, 8; legacy p.27/29)

1. **Prompt issued**: slide 8, "Remove the Node.js 'form-data' package imported into browser client code".
2. **Faulty output**: `import FormData from 'form-data';` plus `headers: { 'Content-Type': 'multipart/form-data' }`.
3. **Root cause**: `form-data` is a Node stream implementation; browsers have a native `FormData`. With no such package
   in the web workspace: `error TS2307: Cannot find module 'form-data' or its corresponding type declarations.`
   The hand-written header also lacks the `boundary` parameter.
4. **Verified manual fix**: `src/lib/formData.ts` builds a native `FormData` and never sets `Content-Type`.
   `test/formData.test.ts` shows the platform adds `multipart/form-data; boundary=…` and that the manual header has no
   boundary. Commit `c05a17d`.

#### A-E1-6 — Full feed refetch per realtime event, no Pusher teardown (slide 8; legacy p.29)

1. **Prompt issued**: slide 8, delta-state synchronization and clean resource teardown.
2. **Faulty output**: `channel.bind('inserted', () => void load());` inside an effect with no cleanup.
3. **Root cause**: every event triggers `GET /api/v2/posts`, and unmount leaves the socket open.
   `AssertionError: refetch on realtime event: expected "vi.fn()" to be called 1 times, but got 2 times` and
   `AssertionError: pusher.disconnect on unmount: expected "vi.fn()" to be called at least once`.
4. **Verified manual fix**: `useFeed` fetches once; `usePusherDelta` dispatches `POST_RECEIVED` (dedupe by `_id` inside
   the reducer) and cleans up with `unbind_all`, `unsubscribe`, `disconnect`. `test/usePusherDelta.test.tsx`,
   `test/App.test.tsx`. Commit `c05a17d`.

### (B) Observed AI failures in this session

#### B-E1-1 — Test run reported clean while React printed an act() warning

1. **Prompt issued**: "Step 2: add env and credential schemas with tests; expected output: 16 passed, no warnings."
2. **Faulty AI output**: the assistant stated the suite was clean after checking only its sandbox (Node 22). On the
   student's machine the same commit printed
   `stderr | test/main.test.tsx > … The current testing environment is not configured to support act(...)`.
3. **Root cause**: React 19 warns when `IS_REACT_ACT_ENVIRONMENT` is not set; the assistant judged the run by the pass
   count and did not reproduce on the target Node version, where the warning was printed.
4. **Verified manual fix**: `test/setup.ts` sets `IS_REACT_ACT_ENVIRONMENT` and fails any test that calls
   `console.error` or `console.warn`. Commit `e09ec3f`; the run at `3899eca` showed `Tests 26 passed (26)` with no `stderr`.

#### B-E1-2 — Dependency commit pushed without the lockfile

1. **Prompt issued**: Step 3 instructions gave the check block (`npm install; … npm test`) and the commit line in the
   same message.
2. **Faulty output**: commit `e09ec3f` added `firebase` and `@testing-library/*` to `apps/web/package.json`, but
   `package-lock.json` was unchanged because `npm install` had not been run (13 files in the commit, no lockfile).
3. **Root cause**: a workflow failure shared by the assistant and the student: the commit command did not depend on the
   checks, so it could run first. `npm ci` (and CI in exercise 3) would refuse the mismatched lockfile.
4. **Verified manual fix**: `npm install` then a separate commit `3899eca` ("build: lock firebase and testing-library
   dependencies", 1905 insertions in `package-lock.json`); tests then passed 26/26. From Step 4 on, the commit line is
   labelled "only after the check block is green".

#### B-E1-3 — Definition-of-done grep can never be empty

1. **Prompt issued**: plan DoD: `git grep -nE "gridfs|herokuapp|ReactDOM\.render|: any\b|form-data"` must return nothing.
2. **Faulty output**: the pattern matches correct code: `form-data` inside the MIME type `multipart/form-data`
   (`test/formData.test.ts`, `src/lib/formData.ts`), and `: any\b` inside the comment `// AC-12: any console.error…`
   (`test/setup.ts`), as found in the assistant's sandbox.
3. **Root cause**: substring patterns written without checking them against a real codebase.
4. **Verified manual fix**: grep for imports only, `from .form-data.`; `any` is enforced by ESLint
   `@typescript-eslint/no-explicit-any: error`. Result: `grep-exit=1` and a clean lint at `afee241`.

#### B-E1-4 — Test clicked a button outside act() (caught before delivery)

1. **Prompt issued**: "Sprint 1: test that card state survives a prepend (stable keys)."
2. **Faulty AI output**: `screen.getByRole('button', { name: 'Like evidence from Older' }).click();`
3. **Root cause**: a direct DOM `.click()` updates React state outside `act()`. The `test/setup.ts` guard failed it in
   the assistant's sandbox: `AssertionError: console.error / console.warn was called during the test`.
4. **Verified manual fix**: `await user.click(…)` from `@testing-library/user-event`. Commit `afee241`; 58/58 pass.

#### B-E1-5 — Assumed download location for a script

1. **Prompt issued**: "Step 5: run the attached script."
2. **Faulty AI output**: `powershell -ExecutionPolicy Bypass -File "$HOME\Downloads\step5.ps1"`
3. **Root cause**: the assistant assumed the browser saved the file to `Downloads`. Result:
   `The argument 'C:\Users\bbaoh\Downloads\step5.ps1' to the -File parameter does not exist.`
4. **Verified manual fix**: files delivered as paste blocks instead; 17 `wrote …` lines, then commit `afee241`.

### (C) Anticipated risks, not observed

#### C-E1-1 — Slide 23 uses deprecated Zod string formats

`z.string().url()` / `z.string().datetime()` are deprecated in Zod 4 (they still work, so nothing failed). `PostSchema`
uses `z.url()` and `z.iso.datetime()` (checked in `node_modules/zod/v4/classic/schemas.d.ts`). Commit `c05a17d`.

#### C-E1-2 — Slide 23 `useState(initialPosts)` ignores later data

Same finding as `homework/1` C1-6 (`badcc44`). Avoided with a reducer seeded by `FEED_LOADED`. Commit `c05a17d`.

#### C-E1-3 — Missing `key` and clickable `<div>` (slide 8; legacy p.23)

Legacy reproduction prepared but **not run** on the student's machine (VERIFICATION L9, L10). Guarded by
`test/PostStream.test.tsx` (state stays on the right card after a prepend; the console guard fails on a key warning)
and `test/EvidencePostCard.test.tsx` (three native buttons, no `.post__option`, no `[role=button]` on non-buttons).
Commit `afee241`.

#### C-E1-4 — StrictMode WebSocket warning mistaken for a teardown bug

In development the console shows `WebSocket … closed before the connection is established`. This is React StrictMode
running the effect twice; the production preview build shows no such warning
(`docs/exercise-1/screenshots/sprint1-console-preview.png`).

---

## Exercise 2

Branch `exercise/2` (Ex 1.1, Ex 1.2, Sprint 2). Entries dated 2026-12-14. Output pasted from the student's machine
unless marked as seen in the assistant's sandbox. Full outputs: `docs/exercise-2/VERIFICATION.md`.

### (A) Defects in slide sample code

#### A-E2-1 - Mongoose 5 callbacks (slide 11)

1. **Prompt issued**: slide 11, "Fix legacy Mongoose code to modern 8.x".
2. **Faulty output**: `LegacyPost.find({}, (err, docs) => console.log(err, docs));`
3. **Root cause**: Mongoose 7 removed callback support from model methods; legacy samples still use error-first
   callbacks. `MongooseError: Model.find() no longer accepts a callback`.
4. **Verified manual fix**: `await PostModel.find().sort({ createdAt: -1 }).limit(20).lean()` in an async route;
   `apps/api/test/posts.db.test.ts` (in-memory MongoDB) passes. Commit `26c6427`.

#### A-E2-2 - Removed driver options `useNewUrlParser` / `useUnifiedTopology` (slide 11)

1. **Prompt issued**: slide 11, "legacy Mongoose crashes" on these options.
2. **Faulty output**: `mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true })`.
3. **Root cause**: the options have had no effect since driver 4.0. Through Mongoose 8 (driver 6.22) they print
   `[MONGODB DRIVER] Warning: useNewUrlParser is a deprecated option …`; on driver 7.10,
   `new MongoClient(uri, flags)` throws `MongoParseError: options usenewurlparser, useunifiedtopology are not supported`.
   The slide's "crash" is true on the current driver, not on the one Mongoose 8 bundles.
4. **Verified manual fix**: `connectDb(uri)` calls `mongoose.connect(uri)` with no options. Commit `26c6427`.

#### A-E2-3 - Signing route without authentication (slide 12)

1. **Prompt issued**: slide 12, Sprint 2 signing endpoint.
2. **Faulty output**: `legacy.post('/api/v2/media/sign', (req, res) => { … api_sign_request({ timestamp }, secret) … })`
3. **Root cause**: no guard and no validation, so anyone can obtain a signature for any upload.
   Anonymous request: `AssertionError: expected 200 to be 401`.
4. **Verified manual fix**: `createAuthGuard` before `SignRequestSchema.parse`; `apps/api/test/media-sign.test.ts`
   (16 tests, including "checks auth before validation"). Commit `2ef8377`.

#### A-E2-4 - Avatar upload trusts the file name (slide 11)

1. **Prompt issued**: slide 11, "Defend Memory Proxy Uploads against arbitrary executable injection".
2. **Faulty output**: `fileFilter: (_req, file, cb) => cb(null, /\.(png|jpe?g|webp)$/i.test(file.originalname))`,
   no `limits`.
3. **Root cause**: the extension and MIME type are client-controlled, and there is no size cap.
   `AssertionError: MZ file named .png: expected 200 to be 400` and `AssertionError: 6 MB file: expected 200 to be 413`.
4. **Verified manual fix**: multer 2.5.0, `limits.fileSize` 5 MB, synchronous MIME `fileFilter`, magic-byte check,
   `MulterError` mapped to 413/400; `apps/api/test/avatar.test.ts` (11 tests). Commit `943996a`.

### (B) Observed AI failures in this session

#### B-E2-1 - Plan claimed the legacy flags never crash

1. **Prompt issued**: the session plan stated as certain that the two flags "only print a DeprecationWarning, they do
   not crash" on Mongoose 8 + driver 6.22.
2. **Faulty output**: TASK_DECOMPOSITION C4 (commit `5fc9992`) repeated the claim as the expected result.
3. **Root cause**: the claim was checked only against the driver bundled with Mongoose. The repository also contains
   driver 7.10 (via `mongodb-memory-server`), where the same options throw `MongoParseError` (VERIFICATION L3b).
4. **Verified manual fix**: the reproduction script prints both cases; C4 and audit A-E2-2 now record both. This commit.

#### B-E2-2 - Wrong expected output for `npm ls mongodb`

1. **Prompt issued**: step 3 instructions said the line under `mongoose` must read `mongodb@6.22.0 overridden`,
   otherwise stop.
2. **Faulty output**: npm 11 printed `mongoose@8.24.13` -> `mongodb@6.22.0` with no `overridden` label.
3. **Root cause**: the expectation came from npm 10 in the assistant's sandbox; npm 11 formats `npm ls` differently.
4. **Verified manual fix**: the override is proven by the version instead: Mongoose declares `~6.20.0`, and `6.22.0`
   can only come from the root `overrides`. Tests then passed (`11 passed`). Commit `26c6427`.

#### B-E2-3 - Stale remote ref read as repository state (caught before use)

1. **Prompt issued**: "Step 3: build the Express app on `exercise/2`."
2. **Faulty AI output**: the assistant read `origin/exercise/2` in its local clone without fetching and saw the full
   `homework/1` API, which would have meant the branch already contained the homework code.
3. **Root cause**: the clone's remote-tracking ref predated the force-push that reset the branch.
4. **Verified manual fix**: `git fetch` showed `68d5f05` with only `apps/api/src/app.ts` and `index.ts`; Step 3 was built
   on the fetched ref. No wrong file was delivered.

### (C) Anticipated risks, not observed

#### C-E2-1 - GHSA-qvfw-j98x-7q72 (multer async `fileFilter` limit bypass)

Not reproduced on this branch (it needs multer < 2.3.0 and the exact trigger). Mitigated by `multer@2.5.0` and a
synchronous `fileFilter`. The advisory's real scope is recorded in `homework/1` C1-2 (`badcc44`).

#### C-E2-2 - Slide 25 size schema and `parse()` status code

`z.number().max(5MB)` accepts 0, negatives and fractions (`homework/1` C1-3), and `Schema.parse` in a route returns
500 without an error mapper (`homework/1` A1-2). Covered by `apps/api/test/media-sign.test.ts` (zero, negative,
fractional, string size -> 400). Commit `2ef8377`.

#### C-E2-3 - File size cannot be bound by a Cloudinary signature

The 5 MB limit is enforced by the client and the sign route only (`homework/1` C1-4). Documented in ADR-001.

#### C-E2-4 - Mocked upload tests cannot prove the real signature

The web tests fake `XMLHttpRequest`. The live run (`upload` 200 to Cloudinary, `posts` 201) is the evidence that the
real service accepts the signed parameters (`docs/exercise-2/screenshots/sprint2-network-feed.png`).

#### C-E2-5 - Database tests could not run in the assistant's sandbox

`mongodb-memory-server` binary downloads were refused there (`fastdl.mongodb.org` 403), so the 10 database tests ran
first on the student's machine, where they passed.

#### C-E2-6 - Two critical MongoDB driver advisories accepted

`npm audit` reports GHSA-qmhq-mh7j-xr7c and GHSA-c5cf-gf4q-92vj in the driver. Fixing them means Mongoose 9, which the
lab forbids; `npm audit fix --force` is never run. Same decision as `homework/1` C1-1.

## Exercise 3

Branch `exercise/3` (Ex 2.1, Ex 2.2, Ex 3.1, Ex 3.2, Sprint 3). Entries dated 2026-12-15. Output pasted from the
student's machine unless marked as seen in the assistant's sandbox. Full outputs: `docs/exercise-3/VERIFICATION.md`.
Entries already logged for homework 2 are referenced, not repeated.

### (A) Defects in slide sample code and slide data

#### A-E3-1 - Slide 26 sample tool does not parse and uses `any`

1. **Prompt issued**: slide 26, Sprint 3 code contract part A (`check_env_leaks`).
2. **Faulty output**: `}, async ({ dir }) -> {` and `} catch (err: any) { … ${err.message} … }`.
3. **Root cause**: `->` is not JavaScript; the snippet was never compiled. After fixing the arrow, `any` breaks the
   repository rule `@typescript-eslint/no-explicit-any`. ESLint on the copied snippet: `Parsing error: Expression
   expected`, then `Unexpected any. Specify a different type`. The sample also returns "Clean" without scanning, has
   no `outputSchema` / `structuredContent` (required by slide 17), and accepts any `dir` (path traversal).
4. **Verified manual fix**: `checkEnvLeaks.ts` with `resolveInside` (rejects paths outside the repo), real rules,
   masked values, `outputSchema`, `isError: true` when findings exist; `test/checkEnvLeaks.test.ts`. Commit `f780d15`.

#### A-E3-2 - Slide 27 agent contract conflicts with slide 14 and names a retired model id

1. **Prompt issued**: slide 27, `ToolLoopAgent` contract.
2. **Faulty output**: `model: 'anthropic/claude-3-5-sonnet-20241022'`, `stopWhen: isStepCount(15)`.
3. **Root cause**: slide 14 requires 20 steps; slide 27 copies the homework value. A hard-coded dated model id ties
   the agent to one provider version and gives tests no seam.
4. **Verified manual fix**: `createQaAgent({ model, tools })` takes the model as a parameter (Gemini via `@ai-sdk/google`
   in the CLI, `MockLanguageModelV4` in tests), `isStepCount(20)`; `test/qaAgent.test.ts` stops at exactly 20 steps.
   Commit `613ac89`. Decision recorded as TASK_DECOMPOSITION C4.

#### A-E3-3 - Slide 17 calls tool findings "JSON-RPC errors"

1. **Prompt issued**: slide 17, "returning structured JSON-RPC errors with `isError: true`".
2. **Faulty output**: the wording implies a JSON-RPC `error` object.
3. **Root cause**: in MCP, `isError` belongs to a normal `CallToolResult`; a JSON-RPC error would hide the findings
   from the model.
4. **Verified manual fix**: findings return a normal result with `isError: true` and `structuredContent { findingCount,
   findings }`. Tests assert both. Commits `f780d15`. TASK_DECOMPOSITION C2.

#### A-E3-4 - Slide 15-16 figures moved to the wrong question, population or year

1. **Prompt issued**: slides 15-16 ("60,000 production repositories", "69.3% encounter plausible but incorrect AI
   code", "-19% entry-level hiring", "Vite 92%", "48% of tech leads", "WCAG 2.2 enforced under the EAA").
2. **Faulty output**: the numbers as printed on the slides.
3. **Root cause**: real figures were attached to different measures. Example: 69.3% in Stack Overflow 2026 is the
   share using AI for "Generating code in a familiar area", not an error rate.
4. **Verified manual fix**: `docs/exercise-3/SKILLS_2026.md` section 1: 12 claims, 4 VERIFIED, 7 CORRECTED,
   1 UNVERIFIED, each with URL and access date. Commit `53f4309`.

### (B) Observed AI failures in this session

#### B-E3-1 - Host-header test passed for the wrong reason

1. **Prompt issued**: write a test that a request with a foreign `Host` header is rejected (L4).
2. **Faulty output**: the first test sent the header with `fetch(url, { headers: { Host: 'evil.example' } })` and got
   200.
3. **Root cause**: `Host` is a forbidden request header in the Fetch standard; Node's `fetch` silently drops it, so
   the server never saw a foreign host.
4. **Verified manual fix**: the test uses `node:http` `request()` with an explicit `Host` header, which reaches the
   server and is rejected; `test/http.test.ts`. Commit `13ca0a7`.

#### B-E3-2 - Self-audit flagged its own test fixture

1. **Prompt issued**: run `check_env_leaks` on the repository itself (`audit:self`).
2. **Faulty output**: findings on `apps/web/test/env.test.ts` lines 12-13, the fake `VITE_*_SECRET` values used to
   prove the env schema strips secrets.
3. **Root cause**: the rule cannot tell a deliberate fake fixture from a leak.
4. **Verified manual fix**: an explicit, greppable `check-env-leaks: allow` marker on those lines; the allow path has its
   own test. `audit:self` then reported `0 finding(s)`. Commit `f780d15`.

#### B-E3-3 - `browser_click` called with an outdated argument shape

1. **Prompt issued**: drive the Sprint 1 feed through `@playwright/mcp@0.0.87` and press Like by snapshot ref.
2. **Faulty output**: `callTool({ name: 'browser_click', arguments: { element: '…', ref: likeRef } })`.
   Tool result: `Invalid arguments for tool "browser_click": ✖ Invalid input: expected string, received undefined
   → at target`. The script still reported the check as a plain FAIL, because it did not inspect `isError`.
3. **Root cause**: the argument name was written from memory of older Playwright MCP releases instead of from the
   server's own `inputSchema`; and the script ignored the tool-level `isError` flag (the same mistake slide 26 makes).
   Seen in the assistant's sandbox.
4. **Verified manual fix**: read `listTools()` (`browser_click` requires `target`), pass `target: likeRef`, and throw when
   `clickResult.isError` is true. After the fix the snapshot shows `button "Unlike evidence from sample_reporter"
   [active] [pressed]`. `tests/e2e/scripts/mcpSnapshot.ts`, this commit.

#### B-E3-4 - Snapshot check assumed attribute order

1. **Prompt issued**: assert that Like is pressed in the MCP snapshot.
2. **Faulty output**: regex `/- button "Unlike evidence from sample_reporter" \[pressed\]/` failed on
   `… [active] [pressed] …`.
3. **Root cause**: Playwright MCP prints `[active]` for the focused element before `[pressed]`; the check encoded one
   observed ordering. Seen in the assistant's sandbox.
4. **Verified manual fix**: `/- button "Unlike evidence from sample_reporter"[^\n]*\[pressed\]/`. Same script, this commit.

#### B-E3-5 - Sandbox npm would have corrupted the lockfile

1. **Prompt issued**: add the `tests/e2e` workspace (step 7).
2. **Faulty output**: in the assistant's sandbox (npm 10), `npm install` rewrote `package-lock.json` and dropped every
   `"libc": [...]` field from the platform-specific packages.
3. **Root cause**: a different npm major serialises the lockfile differently. Shipping that file would make `npm ci`
   behave differently on the student's npm 11 and in CI.
4. **Verified manual fix**: the sandbox lockfile was discarded; the student generated it with npm 11 and CI `npm ci`
   succeeded on run 49467596789. Commit `6a1fb23`. Caught before delivery.

#### B-E3-6 - Inherited `AGENTS.md` claims were stale

1. **Prompt issued**: update root `AGENTS.md` for exercise 3 (step 6).
2. **Faulty output**: the homework version said CI uses "the same Node major as local" and described realtime dedupe
   by `clientRequestId`.
3. **Root cause**: text written for an earlier branch was carried forward without re-checking; local is Node 26, CI is
   Node 24, and this branch dedupes by `_id`.
4. **Verified manual fix**: corrected runtime and realtime rows. Commit `3d3eae5`.

#### B-E3-7 - Agent default model no longer available to new projects

1. **Prompt issued**: prepare the QA agent CLI for a live Gemini run (2026-12-16).
2. **Faulty output**: `google(process.env['GEMINI_MODEL'] ?? 'gemini-2.5-flash')` in `src/agent/cli.ts` (commit `613ac89`).
3. **Root cause**: the model id was chosen from memory. Google's deprecations page says the 2.5 models keep being
   served but only to users who used them before, and recommends 3.5 Flash-Lite or 3.8 Flash for new projects
   (https://ai.google.dev/gemini-api/docs/deprecations, page updated 2026-10-22). A new student key would likely be
   refused. Caught by reading the page before the first live run, not by a failure.
4. **Verified manual fix**: default `gemini-3.8-flash` (id from https://ai.google.dev/gemini-api/docs/models),
   still overridable with `GEMINI_MODEL`; typecheck clean, `Tests 39 passed (39)`. Same commit as the trace script.

### (C) Anticipated risks, not observed

#### C-E3-1 - Playwright MCP snapshot omits `article` names

`@playwright/mcp@0.0.87` (Playwright `1.66.0-alpha`) prints `- article [ref=…]` without a name, although each card
has `aria-labelledby`. Checked in the assistant's sandbox with Playwright 1.66.0: `getByRole('article', { name:
'sample_reporter' })` finds 1 element and `ariaSnapshot()` prints `article "sample_reporter"`. An agent reading the
MCP snapshot could report a false "unnamed landmark". The snapshot script therefore counts articles but does not
judge their names.

#### C-E3-2 - npm `allowScripts` may start blocking install scripts

npm 11.20 warns `4 packages have install scripts not yet covered by allowScripts` (esbuild, mongodb-memory-server,
@firebase/util, protobufjs). If a future npm blocks them by default, `vite build` (esbuild binary) and the API tests
(MongoDB binary) break in CI. Mitigation when it happens: `npm install-scripts approve esbuild mongodb-memory-server`.

#### C-E3-3 - Prompt injection through audited file contents

`read_source_file` returns repository text to the agent. A planted comment could ask the agent to write files.
Mitigation already in place: `applyPatch` needs user approval, writes only under `.agent-patches/`, and the loop is
capped at 20 steps (`613ac89`).

#### C-E3-5 - Trace numbers are a best case

`LCP=171 ms CLS=0.01 INP=29 ms` come from one headless run on a desktop with CPU throttling 1x, no network throttling,
and a mocked API on localhost. A mid-range phone on a real network would be slower; the 497 kB JavaScript bundle is
the first thing to cut (code-split Firebase and Pusher). These are lab data, not field data (CrUX disabled).

#### C-E3-4 - CI proves the mocked app, not the integrations

E2E mocks `/api/v2/posts`; CI has no Cloudinary, Firebase or Atlas credentials. A broken credential or CORS rule would
pass CI. Covered manually in exercise 2; MongoDB driver advisories accepted as in C-E2-6.

---

## Homework 1

### (A) Defects in slide sample code

_To be filled during homework 1._

### (B) Observed AI failures in this session

_To be filled during homework 1._

### (C) Anticipated risks, not observed

_To be filled during homework 1._

---

## Homework 2

_To be filled during homework 2._

---

## Homework 3

_To be filled during homework 3._