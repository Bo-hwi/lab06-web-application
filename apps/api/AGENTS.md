# AGENTS.md - apps/api (Express API)

Applies to files under `apps/api/`. Root `AGENTS.md` still applies; this file adds server rules.

## Commands

```powershell
npm run dev:memory -w apps/api   # in-memory MongoDB, data is lost on exit
npm run dev -w apps/api          # needs MONGODB_URI in apps/api/.env
npm run test -w apps/api         # Vitest + supertest + mongodb-memory-server
npm run typecheck -w apps/api
```

## Rules

- Express 5: async route handlers without try/catch; errors reach `src/middleware/errorHandler.ts`
  (ZodError -> 400, MulterError -> 413/400, HttpError -> its status, anything else -> 500 without details).
- Order on protected routes: auth guard (401) before body validation (400).
- Validate request bodies with Zod `.parse()`; author fields come from the verified token, never from the body.
- Mongoose 8: `mongoose.connect(uri)` with no legacy options; no callbacks; `.lean()` for reads; keep the indexes
  `{ createdAt: -1 }` and `{ authorUid: 1, createdAt: -1 }`.
- Media: the API signs, the browser uploads to Cloudinary. The only file the API accepts is the avatar
  (multer >= 2.3.0, synchronous `fileFilter`, `limits.fileSize` 5 MB, magic-byte check).
- `POST /api/v2/posts` stores a `mediaUrl` only on our Cloudinary cloud inside `evidence-feed/<uid>/`.

## Secrets

`CLOUDINARY_API_SECRET`, `FIREBASE_SERVICE_ACCOUNT_BASE64` and `MONGODB_URI` live only in `apps/api/.env`
(gitignored). Never log them, return them, or put them in tests; tests use `test/helpers.ts` fakes.
