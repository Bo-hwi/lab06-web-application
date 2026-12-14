# Exercise 1 — Task Decomposition

Branch: `exercise/1` (from `main` at `f134bd8`).
Covers: Exercise 0.1, Exercise 0.2 and In-Class Sprint 1.

## 1. Goal and scope

Upgrade the legacy Lab 6 client to React 19 + TypeScript strict + Zod, fix the feed hygiene bugs, and
deliver the typed Sprint 1 social evidence feed shell.

Sources: Lab 6 slide 4 (deprecation audit), slide 7 (Ex 0.1), slide 8 (Ex 0.2), slide 9 (Sprint 1),
slide 23 (Sprint 1 code contract), slide 33 (rubric, first 25 points).

Out of scope on this branch (moved to `exercise/2`): real media upload, signing endpoint, Express API.
The Sprint 1 upload form is a shell: it validates and collects input but sends no network request.

Data policy: Himass and TanVuu are real people. Seed posts and stories are labelled **SAMPLE** in the UI;
no new claims about them are invented.

## 2. Legacy → modern

The legacy Lab 6 PDF (pages 5, 18, 23, 27, 29) is not provided with this lab. Each legacy snippet below is
**reconstructed from the slide description**, placed in an uncommitted scratch file, run through `tsc` or
Vitest to capture a failing output, then deleted. Outputs go to `VERIFICATION.md`.

| # | Slide bullet | Legacy defect (reconstructed) | Modern fix | Proof |
|---|--------------|-------------------------------|------------|-------|
| L1 | Ex 0.1 — purge `ReactDOM.render` (p.18) | `ReactDOM.render(<App />, root)` | `createRoot(container).render(<StrictMode>…)` with a null guard on `#root` | `tsc` error on scratch file; `git grep ReactDOM.render` empty |
| L2 | Ex 0.1 — keystroke auth storm (p.5) | `useEffect(() => onAuthStateChanged(...), [user, username])` | `useAuth()` subscribes once in `useEffect(..., [])` and returns the unsubscribe | Vitest: 10 keystrokes → subscribe called exactly once (legacy: more than 10) |
| L3 | Ex 0.1 — `<center>` and unlabelled `<Input>` | HTML4 `<center>`, inputs without an associated label | Native `<dialog>`, `useId()` + `<label htmlFor>`, no `<center>` | Vitest: `getByLabelText` finds each input; grep `<center` empty |
| L4 | Ex 0.1 — Firebase v8 namespaced SDK | `import firebase from 'firebase/app'` | Modular imports from `firebase/app` and `firebase/auth` | `tsc` error on scratch file |
| L5 | Ex 0.1 — button-level `onClick` submit | Submit logic on a button `onClick` | `<form onSubmit>` + Zod `safeParse`; errors in `role="alert"` linked by `aria-describedby` | Vitest: invalid submit shows the error, Enter key submits |
| L6 | Ex 0.1 — secret isolation | Hard-coded config in source | `lib/env.ts` parses `import.meta.env.VITE_*` with Zod; only public client config | unit test; `.env` ignored |
| L7 | Ex 0.2 — Node `form-data` in the browser (p.27/29) | `import FormData from 'form-data'` + manual `Content-Type: multipart/form-data` | Native `FormData`; helper never sets `Content-Type`, so the browser adds the boundary | Vite build or `tsc` failure on scratch file; unit test on the helper |
| L8 | Ex 0.2 — `postDat` typo (p.27) | `fetch(url, { body: postDat })` | Strict TS rejects it at compile time | `tsc`: `Cannot find name 'postDat'` |
| L9 | Ex 0.2 — missing `key` (p.23) | `posts.map(p => <Post … />)` | `key={post._id}` at the `.map()` call site | Vitest: `console.error` spy never called |
| L10 | Ex 0.2 — `console.log` in JSX, clickable `<div className="post__option">` | `{x ? console.log(x) : null}`, `<div onClick>` | `<button type="button" aria-pressed aria-label>`; no logging in JSX | Vitest: no `div[onclick]`; `aria-pressed` toggles |
| L11 | Ex 0.2 — full `/posts` refetch on each realtime event | `channel.bind('inserted', () => fetchPosts())` | Reducer action `POST_RECEIVED` prepends and dedupes by `_id` | Vitest: fetch mock called once on mount, not again after events |
| L12 | Ex 0.2 — Pusher listeners never cleaned up | no effect cleanup | cleanup calls `channel.unbind_all()`, `pusher.unsubscribe()`, `pusher.disconnect()` | Vitest: unmount → all three called |

## 3. Spec conflicts and decisions

| ID | Conflict | Decision | Reason |
|----|----------|----------|--------|
| C1 | Slides 4/7 ask for "Firebase v10 Modular SDK"; current npm major is 13 | Use `firebase@^13` modular API | Same modular API; v10 is several majors old. Reused from `homework/1` |
| C2 | Slide 23 uses `z.string().url()` and `z.string().datetime()` | Use Zod 4 top-level formats `z.url()` and `z.iso.datetime()` | The method forms are deprecated in Zod 4 (check `node_modules/zod` types before use) |
| C3 | Slide 23 names the hook `useSocialFeed`; slide 9 asks for `usePusherDelta` | `usePusherDelta` only subscribes and dispatches; feed state lives in `feedReducer` | One hook per responsibility; reducer is testable without Pusher |
| C4 | Slide 23 `useState(initialPosts)` ignores posts loaded after the first render | Reducer seeded by an explicit `FEED_LOADED` action | Same finding as `homework/1` audit entry C1-6 (commit `badcc44`) |
| C5 | Slide 8 lists `unbind_all()` + `disconnect()`; slide 23 also calls `unsubscribe('posts')` | Call all three | Unsubscribing is harmless and frees the channel on a shared client |
| C6 | Slide 9 "Stories strip for real-time player incident logs" | Static, typed SAMPLE stories | No realtime story source exists in scope; data policy above |
| C7 | Slide 9 "evidence upload form shell" vs a real upload | Shell only on this branch | Real signed upload is Sprint 2 (`exercise/2`) |
| C8 | Legacy PDF pages are cited but not provided | Reconstruct minimal snippets from slide text; never commit them | Section 2 |
| C9 | Audit IDs from homework (A1-4, C1-6, …) exist only on `homework/*`, not on `main` | Reference them with branch and commit, e.g. "`homework/1` A1-4 (`badcc44`)" | A bare ID would point to nothing on this branch |
| C10 | Slide 9 asks for `aria-pressed` on Like, Verify **and** Share; Share is an action, not a toggle | Share copies the media link and `aria-pressed` reports "link copied"; the accessible name changes with it | Meets the slide while the state stays truthful; a strict ARIA reading would drop `aria-pressed` from Share |
| C11 | The prompt's Definition-of-Done grep `form-data` and `: any\b` also match the MIME type `multipart/form-data` and the comment `AC-12: any console…` | Grep for `from 'form-data'` imports only; `any` is enforced by ESLint `@typescript-eslint/no-explicit-any: error` | The original pattern can never return empty on a correct codebase (audit B-E1-3) |
| C12 | `homework/1` signed in with a Google popup; slide 7 asks for credential and registration schemas | Email/password sign-in and registration validated by `LoginSchema` / `RegisterSchema` | Gives the Zod schemas a real form to guard. The Email/Password provider must be enabled in the Firebase console for a live sign-in |
| C13 | Slide 23 subscribes in a hook that also owns feed state (`useSocialFeed`) | `useFeed` (fetch once, reducer) + `usePusherDelta` (subscribe, dispatch, teardown) | Each hook is tested alone; the realtime hook cannot trigger a refetch |

## 4. Acceptance criteria

| AC | Requirement | Criterion | Verification |
|----|-------------|-----------|--------------|
| AC-01 | React 19 root | `createRoot` + `StrictMode`; throws a clear error if `#root` is missing | Vitest + `git grep "ReactDOM\.render"` empty |
| AC-02 | Strict types | `npm run typecheck` 0 errors; no `any` | command output |
| AC-03 | Credential schemas | `LoginSchema` (email, password ≥ 8) and `RegisterSchema` (+ displayName 2–50) with `z.infer` types | Vitest |
| AC-04 | Env isolation | `lib/env.ts` parses only `VITE_*` public keys; missing key → readable error | Vitest |
| AC-05 | Single auth subscription | 10 keystrokes in the dialog → exactly 1 subscription; unmount → unsubscribe | Vitest |
| AC-06 | Accessible dialog | Native `<dialog>`, labels linked via `useId`, `<form onSubmit>`, errors in `role="alert"` + `aria-describedby` | Vitest |
| AC-07 | Delta feed | Event with a duplicate `_id` → one post; invalid payload ignored; no refetch | Vitest |
| AC-08 | Teardown | Unmount → `unbind_all`, `unsubscribe`, `disconnect` called | Vitest with mocked `pusher-js` |
| AC-09 | Native FormData | Helper returns `FormData`; no `Content-Type` header set by the app | Vitest |
| AC-10 | Sprint 1 shell | `StoriesStrip`, `EvidenceUploadForm`, `PostStream` render from typed `PostProps` / `StoryProps` | Vitest |
| AC-11 | WCAG actions | Like / Verify / Share are `<button>` with `aria-pressed` and `aria-label`; no `div[onclick]` | Vitest + Lighthouse |
| AC-12 | Clean console | No `console.error` / `console.warn` during render (missing keys included) | Vitest spy + DevTools screenshot |
| AC-13 | Legacy grep | `git grep -nE 'gridfs\|herokuapp\|ReactDOM\.render\|from .form-data.' -- apps packages` empty; `any` blocked by ESLint (C11) | command output |

## 5. Tasks

| ID | Task | Depends on | Status | Evidence |
|----|------|------------|--------|----------|
| T0 | This plan | — | done | `3ae0483` |
| T1 | Ex 0.1: `createRoot` entry, `lib/env.ts`, credential schemas, repro L1 + L8 | T0 | done | `3833879`, 16 web tests |
| T2 | Ex 0.1: modular Firebase, `useAuth`, accessible `SignInDialog`, repro L2 + L4 | T1 | done | `e09ec3f` + lockfile `3899eca`, 26 web tests |
| T3 | Ex 0.2: `feedReducer`, `usePusherDelta`, `lib/formData.ts`, repro L7 + L11 + L12 | T1 | done | `c05a17d`, 42 web tests |
| T4 | Sprint 1: typed feed shell (`StoriesStrip`, `EvidenceUploadForm`, `PostStream`, `EvidencePostCard`) | T2, T3 | done | `afee241`, 58 web tests; L9 + L10 legacy repro NOT RUN (see VERIFICATION) |
| T5 | Verification record and audit section `## Exercise 1` | T1–T4 | done | this commit |

## 6. Reused code

Reuse is allowed (slides 19 vs 9 overlap). Code was taken from `homework/1` (branch tip `badcc44`) and cut down
to this branch's scope (no upload, no API, no optimistic posts). Files were rewritten in full, not merged.

| File on this branch | Source on `homework/1` | Source commit | What changed |
|---------------------|------------------------|---------------|--------------|
| `src/lib/env.ts` | `src/lib/env.ts` | `4963375` | Pure `parseClientEnv()` for tests; empty strings rejected; readable error |
| `src/lib/authClient.ts` | `src/lib/authClient.ts` | `4963375` | `signIn(displayName)` replaced by `signIn(LoginInput)` + `register(RegisterInput)` |
| `src/lib/firebase.ts` | `src/lib/firebaseAuthClient.ts` | `4963375` | Google popup replaced by email/password (C12) |
| `src/hooks/useAuth.ts` | same path | `4963375` | Unchanged logic |
| `src/components/SignInDialog.tsx` | same path | `4963375` | Rewritten: email/password/displayName, Zod errors with `aria-describedby` |
| `src/state/feedReducer.ts` | same path | `560b538` | Optimistic actions removed; `POST_RECEIVED` returns the same state on a duplicate |
| `src/hooks/useFeed.ts`, `src/hooks/usePusherDelta.ts` | same paths | `f36096b` | Event renamed `inserted` (slide 23); `api/posts.ts` replaces `api/client.ts` |
| `src/components/StoriesStrip.tsx`, `PostStream.tsx`, `EvidencePostCard.tsx` | same paths | `4963375` | Typed with `StoryProps` / `PostProps`; Verify is local state (no API yet); Share uses `aria-pressed` (C10) |
| `src/components/EvidenceUploadForm.tsx` | same path | `560b538` | Shell only: validation + native `FormData`, no network |
| `src/data/stories.ts`, `src/lib/uploadRules.ts`, `src/styles.css` | same paths | `4963375` | BOM removed; unused CSS dropped |

New on this branch: `src/types/auth.ts`, `src/lib/formData.ts`, `test/setup.ts` (console guard), all tests.

## 7. Commit record

| Step | Commit message | Hash |
|------|----------------|------|
| 1 | `docs: plan exercise 1 core upgrade, feed hygiene and sprint 1` | `3ae0483` |
| 2 | `feat: react 19 createRoot entry with strict env and credential schemas` | `3833879` |
| 3 | `feat: accessible sign-in dialog with single auth subscription` | `e09ec3f` |
| 3b | `build: lock firebase and testing-library dependencies` | `3899eca` |
| 4 | `feat: delta feed reducer with native formdata and pusher teardown` | `c05a17d` |
| 5 | `feat: typed social evidence feed shell for sprint 1` | `afee241` |
| 6 | `docs: record exercise 1 verification and ai failure audit` | this commit |