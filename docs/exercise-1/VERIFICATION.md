# Exercise 1 — Verification

Only output that was run on the student's machine (Windows, PowerShell 5.1, Node 26.12.1, npm 11.20.0) and pasted,
or captured as a screenshot, is recorded here. Anything else is `NOT RUN` with a reason.

Final state verified at commit `afee241`, branch `exercise/1`. All runs on 2026-12-14.

## Automated checks

| Check | Command / action | Actual result (pasted) | AC |
|-------|------------------|------------------------|----|
| Commit history | `git log --oneline origin/main..HEAD` | `afee241` feed shell · `c05a17d` delta reducer · `3899eca` lockfile · `e09ec3f` sign-in dialog · `3833879` createRoot + schemas · `3ae0483` plan | — |
| Strict typecheck | `npm run typecheck` | `@lab06/api` and `@lab06/web` `tsc --noEmit` complete with no errors | AC-02 |
| Lint (incl. `no-explicit-any`) | `npm run lint` | `eslint . --max-warnings=0` completes with no output | AC-02, AC-13 |
| Unit tests | `npm test` | `Test Files  13 passed (13)`, `Tests  58 passed (58)`; no `stderr` lines | AC-01 – AC-12 |
| Production build | `npm run build -w apps/web` | `dist/assets/index-RuGKHzMN.css  2.44 kB` · `dist/assets/index-Bm0laIsL.js  489.87 kB` · `✓ built in 513ms` | — |
| Forbidden patterns | `git grep -nE 'gridfs\|herokuapp\|ReactDOM\.render\|from .form-data.' -- apps packages` | no matches, `grep-exit=1` | AC-01, AC-13 |
| No tracked `.env` | `git ls-files \| Select-String '(^\|/)\.env($\|\.)'` | no output, then `env-tracked-check-done` | AC-04 |
| Web `.env` is ignored | `git check-ignore -v apps/web/.env` | `.gitignore:10:.env      apps/web/.env` | AC-04 |

The grep pattern differs from the one in the original plan: the original also matched the MIME type
`multipart/form-data` and the comment `AC-12: any console…`, so it could never be empty (TASK_DECOMPOSITION C11,
audit B-E1-3). `any` is enforced by ESLint instead.

## Test count per step

| Step | Commit | Result (pasted) |
|------|--------|-----------------|
| 2 | `3833879` | `Test Files  3 passed (3)`, `Tests  16 passed (16)`, plus one `stderr` line `The current testing environment is not configured to support act(...)` (audit B-E1-1) |
| 3 + 3b | `e09ec3f`, `3899eca` | `Test Files  5 passed (5)`, `Tests  26 passed (26)`, no `stderr` |
| 4 | `c05a17d` | `Test Files  8 passed (8)`, `Tests  42 passed (42)`, no `stderr` |
| 5 | `afee241` | `Test Files  13 passed (13)`, `Tests  58 passed (58)`, no `stderr` |

## Legacy reproductions (red, then deleted)

Legacy snippets are **reconstructed from the slide descriptions** (the legacy PDF pages are not provided). Each was
written to an uncommitted scratch file, run, and deleted; `git status --short` afterwards showed no `__legacy_*` file.

| ID | Legacy defect | Scratch file | Red output (pasted) | Fixed in |
|----|---------------|--------------|---------------------|----------|
| L1 | `ReactDOM.render(<App />, …)` | `src/__legacy_repro.tsx` | `src/__legacy_repro.tsx(4,10): error TS2339: Property 'render' does not exist on type 'typeof import(".../node_modules/@types/react-dom/index")'.` | `3833879` |
| L8 | `body: postDat` typo | `src/__legacy_repro.tsx` | `src/__legacy_repro.tsx(9,56): error TS2552: Cannot find name 'postDat'. Did you mean 'postData'?` | `3833879` (strict TS) |
| L2 | `useEffect(() => subscribe(…), [client, username])` | `test/__legacy_auth_storm.test.tsx` | `AssertionError: expected "vi.fn()" to be called 1 times, but got 11 times` | `e09ec3f` |
| L4 | `import firebase from 'firebase/app'; firebase.auth()` | `src/__legacy_firebase_v8.tsx` | `src/__legacy_firebase_v8.tsx(4,30): error TS2339: Property 'auth' does not exist on type 'typeof import(".../node_modules/firebase/app/dist/app/index")'.` | `e09ec3f` |
| L7 | `import FormData from 'form-data'` + manual `multipart/form-data` header | `src/__legacy_form_data.tsx` | `src/__legacy_form_data.tsx(1,22): error TS2307: Cannot find module 'form-data' or its corresponding type declarations.` | `c05a17d` |
| L11 | Realtime event triggers a full `/api/v2/posts` refetch | `test/__legacy_refetch.test.tsx` | `AssertionError: refetch on realtime event: expected "vi.fn()" to be called 1 times, but got 2 times` | `c05a17d` |
| L12 | No Pusher teardown | `test/__legacy_refetch.test.tsx` | `AssertionError: pusher.disconnect on unmount: expected "vi.fn()" to be called at least once` | `c05a17d` |
| L9 | List rendered without `key` | `test/__legacy_feed.test.tsx` | **NOT RUN** on the student machine: the block was provided but not executed before this commit | `afee241`; guarded by `PostStream.test.tsx` and the console guard in `test/setup.ts` |
| L10 | `<div className="post__option" onClick>` and `console.log` in JSX | `test/__legacy_feed.test.tsx` | **NOT RUN** (same reason as L9) | `afee241`; guarded by `EvidencePostCard.test.tsx` |

L2/L11/L12 together: `Tests  2 failed (2)`.

The [Likely] prediction for L7 was a missing module; on this machine `form-data` is not installed, so `tsc` stops at
TS2307. The missing multipart boundary is shown separately by `test/formData.test.ts` ("a hand-written multipart header
has no boundary"), which passes.

## Browser evidence

| Check | Action | Actual result | Evidence | AC |
|-------|--------|---------------|----------|----|
| Sprint 1 layout | `npm run dev -w apps/web`, open `http://localhost:5173`, expand "Bans announced" | Header, Stories strip (2 sourced items + 1 SAMPLE), "Submit evidence" form, "Evidence posts" section. Feed shows `Could not load the feed: Could not load the feed (HTTP 502)` because `exercise/1` has no API (Sprint 2) | `screenshots/sprint1-feed.png` | AC-10, AC-11 |
| Dev console | DevTools Console on the dev server | 3 entries: Pusher `WebSocket … closed before the connection is established` (warning); `Failed to load resource … 502 (Bad Gateway) :5173/api/v2/posts`; `No output language was specified in a Summarizer API request` at `(index):1` (warning) | `screenshots/sprint1-console-dev.png` | AC-12 |
| Production console | `npm run build -w apps/web; npm run preview -w apps/web`, Incognito window, `http://localhost:4173` | Only `Failed to load resource … 502 (Bad Gateway) :4173/api/v2/posts`; Issues: "No issues" | `screenshots/sprint1-console-preview.png` | AC-12 |

Reading of the dev console (confirmed by the production run):

- The WebSocket warning comes from React `StrictMode`, which mounts, cleans up and re-mounts effects in development:
  the first `pusher.disconnect()` runs before the socket opens. It is absent in the production build, which was built
  with the same Pusher keys.
- The Summarizer API warning comes from a browser extension; the app never calls that API, and the warning is absent in
  Incognito (extensions off).
- The 502 is the expected missing API; the UI reports it with `role="alert"` instead of crashing.

## Not run

| Item | Reason |
|------|--------|
| L9, L10 legacy reproductions | Not executed before this commit (see table above) |
| Lighthouse accessibility score | Not part of the slide 9 checklist; homework 1 recorded 100 on the same card markup |
| Live email/password sign-in | The Email/Password provider was not confirmed as enabled in the Firebase console; the header showed an existing session restored from homework 1 |

## Sprint 1 checklist (slide 9)

| Slide 9 criterion | Status | Evidence |
|-------------------|--------|----------|
| React 19 `createRoot` | Done | `src/main.tsx`; `test/main.test.tsx`; L1 |
| Strictly typed `PostProps` and `StoryProps` | Done | `src/types/post.ts` (from Zod `z.infer`) |
| `<StoriesStrip />`, `<EvidenceUploadForm />`, `<PostStream />` shells | Done | `screenshots/sprint1-feed.png`; `test/App.test.tsx` |
| Like / Verify / Share as `<button>` with dynamic `aria-pressed` and `aria-label` | Done | `test/EvidencePostCard.test.tsx` (mouse and keyboard) |
| `usePusherDelta` prepends and dedupes by `_id` | Done | `test/usePusherDelta.test.tsx`; `test/App.test.tsx` |
| Zero console warnings, zero missing-key errors | Done in tests and production build | `test/setup.ts` fails any test that logs; `screenshots/sprint1-console-preview.png` |
