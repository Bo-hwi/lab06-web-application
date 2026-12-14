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