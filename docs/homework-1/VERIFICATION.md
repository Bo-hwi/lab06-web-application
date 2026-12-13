# Homework 1 — Verification

Only output that was actually run and pasted is recorded here. Anything else is `NOT RUN` with a reason.

## Results

| Check | Command / action | Actual result (pasted) | AC |
|-------|------------------|------------------------|----|
| Real `.env` files are ignored | `git check-ignore -v apps/web/.env apps/api/.env .env.example` | `.gitignore:10:.env      apps/web/.env`<br>`.gitignore:10:.env      apps/api/.env`<br>`.gitignore:12:!.env.example     .env.example` | AC-14 |
| `.env.example` is committable | `git status --short` | `?? .env.example` (listed as untracked, not ignored) | AC-14 |

The third `check-ignore` line matches the negation pattern `!.env.example`, which means the template is explicitly **not** ignored.

## Not run yet

| AC | Reason |
|----|--------|
| AC-01 – AC-13, AC-15 | Features not implemented yet (commits 2–6) |
| AC-14 bundle scan | Web bundle has no env usage yet; run after commit 5 |

## Rubric checklist (slide 33)

| Rubric item | Status |
|-------------|--------|
| Strict TypeScript mode with Zod runtime validation | partial — strict config done, Zod pending |
| React 19 `createRoot`, no `ReactDOM.render` | done (scaffold, `8521c24`) |
| Pusher delta deduplication | pending |
| WCAG 2.2 AA feed elements | pending |
| Direct signed upload (Cloudinary) | pending |
| Express 5 async error handling | pending |
| Mongoose 8 descending `createdAt` index | pending |
| Multer >= 2.3.0, sync `fileFilter`, Firebase token guard | pending |