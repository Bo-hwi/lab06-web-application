# AGENTS.md

Rules for any AI coding agent (Copilot, Claude, Codex, Gemini CLI, Cursor) working in this repository.
Closest `AGENTS.md` to the edited file wins; this root file applies everywhere else.

## Approved stack

| Area | Choice |
|------|--------|
| Runtime | Node.js >= 22.12 (CI uses the same major as local) |
| Monorepo | npm workspaces: `apps/web`, `apps/api`, `packages/*`, `tests/e2e` |
| Frontend | React 19 (`createRoot`), Vite 8, TypeScript 6.0 strict, Zod 4 |
| Backend | Express 5 (native async errors), Mongoose 8, Zod 4 |
| Auth | Firebase modular SDK (client) + `firebase-admin` modular (server) |
| Media | Cloudinary signed direct upload (binary never passes through the API) |
| Realtime | Pusher delta events, deduplicated by `_id` and `clientRequestId` |
| Agents | `@modelcontextprotocol/server` v2, AI SDK `ToolLoopAgent` |
| Tests | Vitest, supertest, mongodb-memory-server, Playwright |

TypeScript is pinned to `~6.0.x` because `typescript-eslint` requires `<6.1.0`. Do not upgrade it to 7.x.
Mongoose is pinned to 8.x. Do not install `mongoose@latest`.

## Setup

```powershell
npm install
npm run dev -w apps/api
npm run dev -w apps/web
```

Secrets live only in `.env` files, which are gitignored. Copy `.env.example` and fill in real values locally.

## Verification pipeline (must pass before every commit)

```powershell
npm run typecheck
npm run lint
npm test
npm run build -w apps/web
```

`npm run test:e2e` (Playwright) is added in homework 3.

## Strictly forbidden

- `gridfs-stream`, `multer-gridfs-storage`, or storing media binaries in MongoDB
- `ReactDOM.render` or any `react-dom` legacy root API
- Firebase v8 namespaced SDK (`firebase/app` compat, `firebase.auth()`)
- Node `form-data` package in browser code; use native `FormData`
- Manually setting `Content-Type` for multipart requests
- `*.herokuapp.com` URLs
- Plaintext secrets, private keys, or connection strings in source, tests, docs, or commit messages
- `any` (enforced by ESLint `@typescript-eslint/no-explicit-any: error`)
- `console.log` inside the MCP stdio server; use `console.error` (stdout is reserved for JSON-RPC)
- `multer` below 2.3.0, or an asynchronous `fileFilter`
- Unbounded agent loops; every `ToolLoopAgent` needs `stopWhen` and `toolApproval` for mutating tools

## Before using a package API

Check the installed type definitions in `node_modules/<pkg>/**/*.d.ts`.
Lab slides contain outdated APIs; the installed types are the source of truth.

## Commit and PR rules

- Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`, `ci:`).
- One logical change per commit; stage files explicitly (no `git add .`).
- Every commit is green on the verification pipeline, except an intentional failing `test:` commit.
- Any AI-generated defect that was caught must be logged in `AI_FAILURE_AUDIT.md`.
- Humans commit and push. Agents never run `git commit` or `git push`.