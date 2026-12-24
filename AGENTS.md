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
| Relational data | PostgreSQL through Prisma 7.10 (roles, moderation audit log); optional, on only with `DATABASE_URL` |
| Auth | Firebase modular SDK (client) + `firebase-admin` modular (server) |
| Media | Cloudinary signed direct upload (binary never passes through the API) |
| Realtime | Pusher delta events, deduplicated by `_id` and `clientRequestId` |
| Agents | `@modelcontextprotocol/server` v2, AI SDK 7 `ToolLoopAgent`, `@ai-sdk/google` (model from `QA_AGENT_MODEL`) |
| Tests | Vitest, supertest, mongodb-memory-server, Playwright |

TypeScript is pinned to `~6.0.x` because `typescript-eslint` requires `<6.1.0`. Do not upgrade it to 7.x.
Mongoose is pinned to 8.x. Do not install `mongoose@latest`.
Prisma is pinned to `~7.10.x`: `prisma` 8 has no matching stable `@prisma/client`. The client is generated into `apps/api/src/generated` (gitignored) by `npm run generate -w apps/api`.
`moderation_audit_log` is append-only: a trigger rejects `UPDATE`, `DELETE` and `TRUNCATE`. Do not remove it.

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

## MCP audit server (`packages/mcp-audit-server`)

Custom MCP server (`@modelcontextprotocol/server` v2, stdio transport) for agents working on this repo.

| Tool | Permission | What it does |
|------|-----------|--------------|
| `scan_env_secrets` | read-only (`readOnlyHint: true`) | Regex scan for Firebase keys, private keys, MongoDB credentials, hardcoded secrets, Heroku URLs; flags `.env` files git does not ignore. Values are masked. |
| `audit_wcag_buttons` | read-only | Static scan of `.tsx` files for clickable `<div>` without `role` + `tabIndex`. |
| `audit_wcag_route` | read-only | Opens a **localhost-only** URL in headless Chromium; returns axe-core WCAG 2.2 AA violations and the ARIA snapshot. |
| `measure_web_vitals` | read-only | Opens a **localhost-only** URL in headless Chromium; returns lab LCP and key-press latency. |
| `propose_a11y_patch` | **mutating** (`readOnlyHint: false`) | Writes a unified diff to `.agent-patches/` that turns clickable `<div>` into `<button>`. Never edits source. Only files under `apps/web/src`. |

Rules:

- The QA agent (`src/agent/qaAgent.ts`) uses `stopWhen: isStepCount(15)` and `toolApproval: { propose_a11y_patch: 'user-approval' }`. Do not remove either.
- Patches are applied by a human: `git apply --check <patch>` then `git apply <patch>`. `.agent-patches/` is gitignored.
- The HTTP endpoint (`src/http.ts`, `POST /mcp`) is stateless, serves protocol 2026-07-28 only, binds to loopback and never registers a mutating tool. Keep the Origin and Host checks in front of it.
- The PR reviewer (`src/review/`, workflow `pr-review.yml`) only comments: no `contents: write`, no fork pull requests, at most 6 model rounds.
- stdout is reserved for JSON-RPC frames. Use `console.error` for all logs in the server.
- Expected tool failures return `isError: true` with a message; never `process.exit` from a tool.

Run:

```powershell
npm test -w packages/mcp-audit-server
npm run dev -w packages/mcp-audit-server          # stdio server for an MCP host
npm run agent -w packages/mcp-audit-server        # needs GOOGLE_GENERATIVE_AI_API_KEY
npm run dev:http -w packages/mcp-audit-server     # POST http://127.0.0.1:3333/mcp
npm run review:pr -w packages/mcp-audit-server    # prints the PR review (dry run)
```

## Browser agent tools (WebMCP, `apps/web/src/agent`)

`list_dossiers` and `get_dossier` are read-only. `sign_petition` is a write: it must go through `consentBroker` and send nothing until the user clicks Approve. Every new writing tool needs the same gate and a test that a refusal sends nothing. Keep `apps/web/public/llms.txt` in step with the tools.

## Commit and PR rules

- Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`, `ci:`).
- One logical change per commit; stage files explicitly (no `git add .`).
- Every commit is green on the verification pipeline, except an intentional failing `test:` commit.
- Any AI-generated defect that was caught must be logged in `AI_FAILURE_AUDIT.md`.
- Humans commit and push. Agents never run `git commit` or `git push`.