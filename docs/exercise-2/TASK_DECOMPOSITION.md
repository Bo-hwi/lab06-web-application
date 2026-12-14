# Exercise 2 - Task Decomposition

Branch: `exercise/2` (from `exercise/1` at `88534e7`).
Covers: Exercise 1.1, Exercise 1.2 and In-Class Sprint 2.

## 1. Goal and scope

Replace the legacy GridFS media path with signed direct uploads, harden the Express 5 media backend, and connect the
Sprint 1 upload form to a real, authenticated upload pipeline.

Sources: Lab 6 slide 10 (Ex 1.1), slide 11 (Ex 1.2), slide 12 (Sprint 2), slides 24-25 (Sprint 2 code contract),
slide 18 (defense: why GridFS was removed, how short-lived signatures prevent arbitrary writes), slide 33 (rubric,
second 25 points).

Out of scope (moved to `exercise/3`): MCP server, QA agent, AGENTS.md hierarchy, CI.

Data policy: unchanged from exercise 1. Posts created in demos are captioned **SAMPLE**.

## 2. Legacy -> modern

Legacy snippets are **reconstructed from the slide descriptions**, run in an uncommitted scratch file, then deleted.

| # | Slide bullet | Legacy defect (reconstructed) | Modern fix | Proof |
|---|--------------|-------------------------------|------------|-------|
| L1 | Ex 1.1 - GridFS sunset | `gridfs-stream` / `multer-gridfs-storage` storing 255 KB chunks in MongoDB | Direct signed upload to Cloudinary; MongoDB keeps only the CDN URL | `npm view ... time.modified` output; ADR-001; `git grep gridfs` empty |
| L2 | Ex 1.2 - Mongoose 5 callbacks | `Post.find({}, (err, docs) => ...)` | `await Post.find().sort({ createdAt: -1 }).lean()` | Scratch script: `MongooseError: Model.find() no longer accepts a callback` |
| L3 | Ex 1.2 - legacy connection flags | `mongoose.connect(uri, { useNewUrlParser: true, useUnifiedTopology: true })` | `mongoose.connect(uri)` | Scratch script output (expected: deprecation warning only, not a crash) |
| L4 | Ex 1.2 - manual try/catch in every route | `try { ... } catch (e) { res.status(500) }` | Express 5 forwards rejected promises to one `errorHandler` | Vitest + supertest: async throw -> 500 JSON |
| L5 | Ex 1.2 - multer < 2.3 with async `fileFilter` | `fileFilter: async (...)`, no `limits.fileSize` | `multer@2.5`, synchronous `fileFilter`, `limits.fileSize` 5 MB, magic-byte check | supertest: `.png` with `MZ` header -> 400; > 5 MB -> 413 |
| L6 | Sprint 2 - unauthenticated signing | Signing route with no token check | Firebase Bearer guard before validation | supertest: missing/invalid token -> 401 |
| L7 | Sprint 2 - secret in the client | Cloudinary API secret in browser code or `VITE_*` | Secret only in `apps/api/.env`; client receives a signature | `Select-String` on `apps/web/dist/assets/*.js` finds no secret |

## 3. Spec conflicts and decisions

| ID | Conflict | Decision | Reason |
|----|----------|----------|--------|
| C1 | Slides 24/25 use R2/S3 presigned PUT; slide 30 and slide 12 allow Cloudinary | Cloudinary signed upload; R2/S3 presigned PUT recorded as the alternative in ADR-001 | Free tier without a card; account and keys already used in `homework/1` |
| C2 | TTL: slide 11 `expiresIn <= 300s`, slide 25 `120s`, slide 30 `ttl: 3600` | No configurable TTL: a Cloudinary signature is checked against its `timestamp` and accepted for about one hour. The API does not claim a TTL it cannot enforce | `expiresIn` is an S3/R2 presigner option; see `homework/1` C2 (`badcc44`). The short-lived scope comes from binding the signature to `timestamp`, `folder` and `allowed_formats` |
| C3 | Slide 11 calls GHSA-qvfw-j98x-7q72 a "multipart boundary DoS" | `multer@2.5` with a synchronous `fileFilter` and `limits.fileSize` | The advisory is a `limits.fileSize` bypass with an async `fileFilter`, fixed in 2.3.0; see `homework/1` C1-2 (`badcc44`) |
| C4 | Slide 11 says legacy Mongoose "crashes" on `useNewUrlParser` / `useUnifiedTopology` | Reproduce both: the flags are expected to log a deprecation warning only; the crash comes from callbacks | Record what the driver actually does, not the slide wording (L2, L3) |
| C5 | Slide 19 indexes `{ createdAt: 1 }`; slide 25 and the rubric want descending | `{ createdAt: -1 }` and `{ authorUid: 1, createdAt: -1 }` | Matches `.sort({ createdAt: -1 })` and per-author queries |
| C6 | Slide 12 "native fetch or XMLHttpRequest ... with a progress bar" | `XMLHttpRequest` with `upload.onprogress` | `fetch` exposes no upload progress events |
| C7 | Slide 25 `size: z.number().max(5MB)` accepts 0, negatives and fractions | `z.number().int().positive().max(5 * 1024 * 1024)` | Same as `homework/1` C1-3 (`badcc44`) |
| C8 | Slide 25 calls `Schema.parse(req.body)`, so invalid input becomes a 500 | `errorHandler` maps `ZodError` to 400 | Same as `homework/1` A1-2 (`badcc44`) |
| C9 | Slide 25 uses `req.user` without declaring it | Module augmentation `types/express.d.ts` | Same as `homework/1` A1-1 (`badcc44`) |
| C10 | Order of checks on `/api/v2/media/sign` | Auth (401) before body validation (400) | An anonymous caller learns nothing about the accepted input (slide 18 defense question) |
| C11 | Slide 11 lists `authorUid`, `mediaUrl`, `caption`; the exercise 1 client also shows `username` | Store `username` from the verified token's display name | The feed contract (`PostSchema` in `apps/web`) already requires it |
| C12 | Rubric "zero RAM media" vs slide 11 "proxy small avatar files in memory" | Evidence images never touch the API; only the avatar route uses multer memory storage | Satisfies both |
| C13 | No working MongoDB Atlas connection (TLS issue since Lab 5) | Tests and the local demo use `mongodb-memory-server` | Production keeps `MONGODB_URI` |

## 4. Acceptance criteria

| AC | Requirement | Criterion | Verification |
|----|-------------|-----------|--------------|
| AC-01 | GridFS removed | ADR-001 with dated `npm view` evidence; `git grep -n gridfs -- apps packages` empty | doc + command |
| AC-02 | Mongoose 8 hygiene | `mongoose.connect(uri)` with no legacy flags; no callbacks; legacy repro output recorded | scratch output |
| AC-03 | Post schema | `authorUid`, `username`, `mediaUrl`, `caption`, `timestamps: true`, indexes `{ createdAt: -1 }` and `{ authorUid: 1, createdAt: -1 }` | model test |
| AC-04 | Async errors | A rejected promise in a route returns 500 JSON without try/catch | supertest |
| AC-05 | Auth guard | Missing or invalid Bearer token -> 401 on `/api/v2/media/sign` and `POST /api/v2/posts` | supertest |
| AC-06 | Sign validation | MIME outside jpeg/png/webp, size > 5 MB, or a non-positive / non-integer size -> 400 | supertest |
| AC-07 | Signature | Valid request -> signature recomputed with the API secret matches; secret never in the response | supertest |
| AC-08 | Post persistence | `POST /api/v2/posts` accepts only a `mediaUrl` on our Cloudinary cloud and the caller's folder -> 201 | supertest |
| AC-09 | Avatar hardening | multer >= 2.3.0, sync `fileFilter`, magic bytes; `MZ` file named `.png` -> 400; > 5 MB -> 413 | supertest |
| AC-10 | Client gate | File > 5 MB or wrong type blocked before any request | Vitest |
| AC-11 | Direct upload | `XMLHttpRequest` to `api.cloudinary.com`, `<progress>` updates, status in `aria-live` | Vitest + DevTools Network screenshot |
| AC-12 | Error UX | 401 from the sign route shows a readable error | Vitest |
| AC-13 | Zero bundle leaks | Built client contains no Cloudinary API secret | `Select-String` on `dist` |

## 5. Tasks

| ID | Task | Depends on | Status | Evidence |
|----|------|------------|--------|----------|
| T0 | This plan | - | in progress | this commit |
| T1 | Ex 1.1: ADR-001 GridFS sunset and direct-upload architecture | T0 | todo | AC-01 |
| T2 | Ex 1.2: Express 5 app, Mongoose 8 `Post` model, `errorHandler`, posts list; repro L2, L3, L4 | T0 | todo | AC-02..04 |
| T3 | Sprint 2 BE: Firebase Bearer guard, `/api/v2/media/sign`, `POST /api/v2/posts`; repro L6 | T2 | todo | AC-05..08 |
| T4 | Ex 1.2: avatar ingestion with multer 2.5 and magic bytes; repro L5 | T2 | todo | AC-09 |
| T5 | Sprint 2 FE: signed upload with progress and post persistence | T3 | todo | AC-10..12 |
| T6 | Verification record and audit section `## Exercise 2` | T1-T5 | todo | AC-13, screenshots |

## 6. Reused code

Taken from `homework/1` (branch tip `badcc44`) and cut to this branch's scope; listed per file when each step lands.
Source commits: `b0a18b4` (posts API + Firebase guard), `a3100bc` (Cloudinary sign + avatar), `560b538` (signed
upload client), `6da1804` (in-memory MongoDB dev server).

| File on this branch | Source on `homework/1` | Source commit | What changed |
|---------------------|------------------------|---------------|--------------|
| _filled in by T2-T5_ | | | |

## 7. Commit record

| Step | Commit message | Hash |
|------|----------------|------|
| 1 | `docs: plan exercise 2 direct storage and media backend` | this commit |
| 2 | `docs: record gridfs sunset decision and direct upload architecture` | |
| 3 | `feat: express 5 api with mongoose 8 post schema and async error flow` | |
| 4 | `feat: firebase bearer guard and zod-validated media signing route` | |
| 5 | `feat: hardened avatar ingestion with multer 2.5 and magic bytes` | |
| 6 | `feat: signed direct image upload with progress and post persistence` | |
| 7 | `docs: record exercise 2 verification and ai failure audit` | |
