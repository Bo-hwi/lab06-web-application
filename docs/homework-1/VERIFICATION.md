# Homework 1 — Verification

Only output that was actually run and pasted (or captured as a screenshot) is recorded here.

Final state verified at commit `f36096b` (features) and `6da1804` (local demo script), branch `homework/1`.

## Automated checks

| Check | Command / action | Actual result (pasted) | AC |
|-------|------------------|------------------------|----|
| Real `.env` files are ignored | `git check-ignore -v apps/web/.env apps/api/.env .env.example` | `.gitignore:10:.env      apps/web/.env`<br>`.gitignore:10:.env      apps/api/.env`<br>`.gitignore:12:!.env.example     .env.example` | AC-14 |
| `.env.example` is committable | `git status --short` | `?? .env.example` (untracked, not ignored) | AC-14 |
| Real `.env` files stay out of git after filling them | `git status --short` after writing both `.env` files | only `?? docs/homework-1/screenshots/` listed; no `.env` path | AC-14 |
| Dependency versions | `npm ls mongodb pusher pusher-js` (and earlier `npm ls multer cloudinary`) | `mongodb@6.22.0` under `mongoose@8.24.13`; `pusher@5.3.4`; `pusher-js@8.6.0`; `multer@2.5.0`; `cloudinary@2.11.0` | AC-12, AC-15 |
| Remaining advisories | `npm audit` | 2 critical, both MongoDB driver: GHSA-qmhq-mh7j-xr7c, GHSA-c5cf-gf4q-92vj (accepted risk, audit C1-1). No multer advisory. | AC-12 |
| Strict typecheck | `npm run typecheck` | `@lab06/api` and `@lab06/web` complete with no errors | AC-02 |
| Lint (incl. `no-explicit-any`) | `npm run lint` | `eslint . --max-warnings=0` completes with no output | AC-02 |
| All tests | `npm test` | api: `Test Files  4 passed (4)`, `Tests  42 passed (42)`<br>web: `Test Files  8 passed (8)`, `Tests  44 passed (44)` | AC-03 – AC-13, AC-15 |
| Forbidden patterns | `git grep -nE "gridfs\|herokuapp\|ReactDOM\.render\|: any\b\|as any\b" -- apps` | no matches, `git grep exit: 1` | AC-01, AC-02 |
| Production build | `npm run build -w apps/web` | `dist/assets/index-EVDAdplH.css    2.63 kB`<br>`dist/assets/index-k4nrBcbR.js   488.05 kB`<br>`✓ built in 396ms` | — |
| No secrets in the client bundle | `Select-String -Path apps/web/dist/assets/*.js -Pattern "CLOUDINARY_API_SECRET\|PUSHER_SECRET\|FIREBASE_SERVICE_ACCOUNT" -List` | no matches (only `bundle scan done` printed) | AC-14 |

## Bug reproductions (red, then restored to green)

| Defect | How it was reproduced | Red output (pasted) | After `git restore` | AC |
|--------|----------------------|---------------------|--------------------|----|
| `ZodError` reported as 500 (slide 25) | Removed the `ZodError` branch from `errorHandler.ts` at `b0a18b4` | `Tests  4 failed \| 6 passed (10)`, `AssertionError: expected 500 to be 400` | `Tests  17 passed (17)` | AC-05 |
| `mediaUrl` ownership check enforced | Ran the old 409 test after adding the check | `Tests  1 failed \| 16 passed (17)` (Bob reusing Alice's URL now gets 400 before 409) | test updated, `Tests  39 passed (39)` | AC-06 |
| Missing list `key` (slide 30) | Removed `key={post._id}` from `<li>` in `PostStream.tsx` at `4963375` | `AssertionError: expected "error" to not be called at all, but actually been called 1 times` | `Tests  14 passed (14)` | AC-01, AC-13 |
| Keystroke auth storm (slide 4/7) | Added `useEffect(() => authClient.subscribe(...), [authClient, displayName])` to `SignInDialog.tsx` | `AssertionError: expected "vi.fn()" to be called 1 times, but got 12 times`; `Tests  2 failed \| 12 passed (14)` | `Tests  14 passed (14)` | AC-13 |

## Live demo (real Firebase, Pusher and Cloudinary; in-memory MongoDB)

Run with `npm run dev:memory -w apps/api` and `npm run dev -w apps/web`, credentials in the two ignored `.env` files.

| Check | Action | Actual result | Evidence | AC |
|-------|--------|---------------|----------|----|
| Google sign-in | Sign in from the dialog | Header shows "Signed in as Bảo Huy Trần Ngọc" | `screenshots/network-direct-upload.png` | AC-04 |
| Direct signed upload | Upload a JPEG with a caption, DevTools Network open | `sign` 200 (fetch), `upload` 200 (xhr from `cloudinaryUpload`, 2.01 s), `posts` 201 (fetch, 0.7 kB), image `.jpg` 200 160 kB from the CDN | `screenshots/network-direct-upload.png` | AC-06, AC-07, AC-08 |
| Saved post appears | After upload | Card "Bảo Huy Trần Ngọc · 13 Dec 2026, 22:39" with the uploaded image | `screenshots/network-direct-upload.png` | AC-09 |
| Realtime to a second window | Window B open first (showing the 22:39 post); then a new post from window A | The new post (13 Dec 2026, 22:48) appears in both windows; window B was not reloaded (as reported by the student) | `screenshots/realtime-two-windows.png` | AC-11 |

The image bytes (160 kB) travel browser → Cloudinary; the API only receives the JSON post (0.7 kB). The API server never holds evidence media in memory.

## Accessibility

| Check | Action | Result | Evidence |
|-------|--------|--------|----------|
| Lighthouse Accessibility, desktop | `npm run preview -w apps/web`, Chrome DevTools Lighthouse | **100** | `screenshots/lighthouse-accessibility-run1.png` |
| Lighthouse Accessibility, mobile | same, mobile form factor (as reported by the student) | **100** | `screenshots/lighthouse-accessibility-run2.png` |

The preview had no API behind it, so the feed showed its error state (`502` from the proxy). Lighthouse lists 10 items that need manual checks (for example keyboard focus order); those were not individually audited.

## Completed later, 2026-12-25

These items were open when homework 1 was submitted. They were run against the production API (`https://lab06-api.onrender.com`, branch `homework/3`).

| Item | Actual result |
|------|---------------|
| Real MongoDB Atlas connection | Done in homework 3: the production API logs `MongoDB connected` and posts are stored in Atlas (`docs/homework-3/VERIFICATION.md`) |
| Avatar upload against real Cloudinary | By the student, signed in on the production site, from the browser console because avatars have no UI: a generated 64x64 PNG returned 200 with a `res.cloudinary.com` URL; a text file declared as `image/png` returned 400 |
| Token rejection against the real Firebase project | `POST /api/v2/posts`: no token and `Bearer undefined` returned 401 `Missing bearer token`; a forged token returned 401 `Invalid or expired token` |

## Rubric checklist (slide 33)

| Rubric item | Status | Evidence |
|-------------|--------|----------|
| Strict TypeScript mode with Zod runtime validation | done | strict + `exactOptionalPropertyTypes`; Zod on API bodies, API responses, Pusher payloads |
| React 19 `createRoot`, no `ReactDOM.render` | done | `main.tsx`; forbidden-pattern scan |
| Pusher delta deduplication | done | dedupe by `_id` and `clientRequestId`, tests for both arrival orders |
| WCAG 2.2 AA feed elements and keyboard navigation | done | `<button aria-pressed>`, labelled inputs, 44 px targets; Lighthouse 100 |
| Direct signed upload (Cloudinary) | done | live Network capture |
| Express 5 async error handling | done | `ZodError` → 400, `MulterError` → 400/413, unknown → 500 (reproduced) |
| Mongoose 8 descending `createdAt` index | done | index test |
| Multer >= 2.3.0, sync `fileFilter`, Firebase token guard | done | `multer@2.5.0`, magic bytes, 401 tests |
