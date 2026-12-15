# AGENTS.md

Rules for any AI coding agent (Copilot, Claude, Codex, Gemini CLI, Cursor, Windsurf) working in this repository.

## How these files combine

This repository follows the AGENTS.md convention (https://agents.md, stewarded by the Agentic AI Foundation under the
Linux Foundation): agents read the `AGENTS.md` nearest to the file being edited, so the closest one takes precedence.

| Path | Scope |
|------|-------|
| `AGENTS.md` (this file) | Everything; the default for files with no closer `AGENTS.md` |
| `apps/web/AGENTS.md` | React client |
| `apps/api/AGENTS.md` | Express API |
| `packages/mcp-audit-server/AGENTS.md` | MCP server and QA agent |

A package file may tighten a root rule; it never loosens a rule in "Strictly forbidden" below.

## Approved stack

| Area | Choice |
|------|--------|
| Runtime | Node.js >= 22.12 locally; CI runs Node 24 LTS |
| Monorepo | npm workspaces: `apps/web`, `apps/api`, `packages/*`, `tests/e2e` |
| Frontend | React 19 (`createRoot`), Vite 8, TypeScript 6.0 strict, Zod 4 |
| Backend | Express 5 (native async errors), Mongoose 8, Zod 4 |
| Auth | Firebase modular SDK (client) + `firebase-admin` modular (server) |
| Media | Cloudinary signed direct upload (binary never passes through the API) |
| Realtime | Pusher delta events, deduplicated by `_id` in the feed reducer |
| Agents | `@modelcontextprotocol/server` v2, AI SDK `ToolLoopAgent` |
| Tests | Vitest, supertest, mongodb-memory-server, Playwright |

TypeScript is pinned to `~6.0.x` because `typescript-eslint` requires `<6.1.0`. Do not upgrade it to 7.x.
Mongoose is pinned to 8.x. Do not install `mongoose@latest`.

## Setup

```powershell
npm install
npm run dev:memory -w apps/api   # API with an in-memory MongoDB
npm run dev -w apps/web          # Vite on http://localhost:5173
```

Secrets live only in `.env` files, which are gitignored. Copy `.env.example` and fill in real values locally.

## Verification pipeline (must pass before every commit)

```powershell
npm run typecheck
npm run lint
npm test
npm run build -w apps/web
npm run test:e2e
npm run audit:self -w packages/mcp-audit-server
```

The same gates run in GitHub Actions (`.github/workflows/ci.yml`) on every push and pull request.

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
- A PR description lists the commands run and their result; a fix includes the test that reproduced the bug.

## Boundaries for agents

- Read-only by default. Writing files happens only through an approved tool call (see `packages/mcp-audit-server/AGENTS.md`).
- Never read or print `.env` files, service-account JSON, or tokens; never paste secrets into prompts, logs or docs.
- Never run `npm audit fix --force` (it upgrades Mongoose to 9.x) or change the `overrides` block in `package.json`.
- Do not edit `AI_FAILURE_AUDIT.md` entries written by a human; append new entries instead.