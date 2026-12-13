# Homework 1 — Task Decomposition

## 1. Goal and scope

Full-stack #JusticeForHimassTanVuu media social evidence feed.

Sources: Lab 6 slide 19 (spec), slides 23–25 and 30 (code contracts), slide 33 (rubric).
Out of scope: bonus slides 36–44.

Data policy: Himass and TanVuu are real people. Only sourced timeline facts from Lab 5 are used;
every evidence post in seeds and demos is labelled **SAMPLE** in the UI.

## 2. Spec conflicts and decisions

| ID | Conflict | Decision | Reason |
|----|----------|----------|--------|
| C1 | Slides 24/25 use R2/S3 presigned PUT; slide 30 uses Cloudinary | Cloudinary signed direct upload | Free tier without a card; slide 10 and 19 allow either |
| C2 | TTL: slide 11 `expiresIn <= 300s`, slide 25 `120s`, slide 30 `ttl: 3600` | No `ttl` field in the response | Cloudinary has no TTL parameter; a signature is valid for one hour from its `timestamp` (Cloudinary authentication-signatures docs) |
| C3 | Index: slide 19 `{ createdAt: 1 }`, slide 25 and rubric descending | `{ createdAt: -1 }` | Matches the feed query `.sort({ createdAt: -1 })` and the rubric; a single-field index is usable in both directions |
| C4 | Rubric "zero RAM media" vs slide 11 "proxy small avatar files in memory" | Evidence images go straight to Cloudinary; only the avatar endpoint (<= 1 MB) uses multer memory storage | Satisfies both: post media never touches the API |
| C5 | Slide 11 describes GHSA-qvfw-j98x-7q72 as a "multipart boundary DoS" | Use `multer@2.5` with a synchronous `fileFilter` and magic-byte checks | The advisory concerns `limits.fileSize` bypass with an async `fileFilter`, fixed in 2.3.0 |
| C6 | Slide 23 `useState(initialPosts)` ignores posts loaded later | Reducer-based feed state seeded by an explicit `FEED_LOADED` action | Initial state is read only on first render |
| C7 | Slide 30 puts `key={post._id}` on the `<article>` inside the card | Key is set at the `.map()` call site | React only reads `key` where the list is built |
| C8 | Slide 30 `verified` is local `useState` | Persist via `POST /api/v2/posts/:id/verify` (`verifiedBy: string[]`) | Local state is lost on reload |
| C9 | New Cloudinary accounts use dynamic folders, where the `folder` upload parameter is discouraged | Keep `folder` for now | Cloudinary still applies it to the public ID, so URLs contain `evidence-feed/<uid>/` and the ownership check works (verified by a real upload). Migration path: `asset_folder` + `public_id_prefix` |
| C10 | Optimistic UI: React 19 `useOptimistic` vs an explicit reducer | Reducer actions `OPTIMISTIC_ADDED` / `OPTIMISTIC_CONFIRMED` / `OPTIMISTIC_FAILED` | Realtime events must dedupe against pending posts by `clientRequestId`; explicit actions make both arrival orders testable |
| C11 | No working MongoDB Atlas connection (Lab 5 TLS issue) | Local demo uses `mongodb-memory-server` via `npm run dev:memory -w apps/api` | Data is not persisted; production keeps `MONGODB_URI` |

## 3. Requirements and acceptance criteria

| AC | Requirement | Criterion | Verification |
|----|-------------|-----------|--------------|
| AC-01 | React 19 root | `createRoot` only; `git grep "ReactDOM.render"` empty | grep output |
| AC-02 | Strict types | `npm run typecheck` 0 errors; ESLint `no-explicit-any` 0 hits | command output |
| AC-03 | Zod at boundaries | API bodies, API responses on the client, and Pusher payloads are parsed with Zod | unit tests |
| AC-04 | Auth guard | Every mutating route returns 401 without a token or with an invalid token | supertest |
| AC-05 | Input validation | Invalid body returns 400 (not 500) | supertest |
| AC-06 | Signing endpoint | `POST /api/v2/media/sign` rejects bad MIME and size > 5 MB with 400; returns a signature that recomputes with the secret | supertest |
| AC-07 | Direct upload | Image bytes go from browser to `api.cloudinary.com`, never through the API | DevTools Network screenshot |
| AC-08 | Upload UX | Native `FormData`, `<progress>` updates, client blocks > 5 MB before any request | Vitest + screenshot |
| AC-09 | Optimistic post | Card appears immediately; rolls back with a visible error on failure | Vitest |
| AC-10 | Idempotency | Same `clientRequestId` twice returns 200 with the original post | supertest |
| AC-11 | Realtime delta | Pusher event prepends a post; duplicates by `_id` or `clientRequestId` are ignored; teardown on unmount | Vitest with mocked `pusher-js` |
| AC-12 | Avatar hardening | Multer >= 2.3.0, sync `fileFilter`, magic-byte check, > 1 MB rejected | supertest |
| AC-13 | Accessibility | Actions are `<button>` with `aria-pressed`/`aria-label`; dialog uses `useId` labels | Vitest + Lighthouse |
| AC-14 | No secret leaks | `.env` ignored; built bundle has no API secrets | `git check-ignore`, `Select-String` on `dist` |
| AC-15 | Mongoose model | Mongoose 8, `timestamps: true`, index `{ createdAt: -1 }`, unique `clientRequestId` | model test |

## 4. Tasks

| ID | Task | Depends on | Status | Evidence |
|----|------|------------|--------|----------|
| T0 | Plan, `.env.example`, ignore proof | — | done | `777953c`, VERIFICATION |
| T1 | Posts API with Firebase token guard and error handler | T0 | done | `b0a18b4`, 17 API tests |
| T2 | Cloudinary signing endpoint and hardened avatar upload | T1 | done | `a3100bc`, 39 API tests |
| T3 | React 19 feed shell with accessible actions | T0 | done | `4963375`, 14 web tests |
| T4 | Signed direct upload with progress and optimistic post | T2, T3 | done | `560b538`, 34 web tests, Network screenshot |
| T5 | Pusher delta sync with dedupe and teardown | T1, T3 | done | `f36096b`, 42 API + 44 web tests |
| T6 | Local demo with in-memory MongoDB | T5 | done | `6da1804` |
| T7 | Verification record and audit | T1–T6 | done | this commit |

## 5. Commit record

| # | Commit message | Hash |
|---|----------------|------|
| 1 | `docs: plan homework 1 media social platform` | `777953c` |
| 2 | `feat: typed express 5 posts api with firebase token guard` | `b0a18b4` |
| 3 | `feat: cloudinary signing endpoint and hardened avatar upload` | `a3100bc` |
| 4 | `feat: react 19 typed social feed shell with accessible actions` | `4963375` |
| 5 | `feat: signed direct upload with progress and optimistic post` | `560b538` |
| 6 | `feat: pusher delta feed sync with dedupe and teardown` | `f36096b` |
| 7 | `chore: in-memory mongodb dev server for local demo` | `6da1804` |
| 8 | `docs: record homework 1 verification and ai failure audit` | this commit |

## 6. Completion criteria

- `npm run typecheck`, `npm run lint` (0 errors, 0 warnings) and `npm test` pass.
- `git grep -nE "gridfs|herokuapp|ReactDOM\.render|: any\b"` returns nothing.
- Every AC above has pasted evidence in `VERIFICATION.md` or is marked `NOT RUN` with a reason.
- Branch `homework/1` pushed.