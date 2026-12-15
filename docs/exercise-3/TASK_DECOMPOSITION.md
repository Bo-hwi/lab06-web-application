# Exercise 3 - Task Decomposition

Branch: `exercise/3` (from `exercise/2` at `cae9001`).
Covers: Exercise 2.1, Exercise 2.2, Exercise 3.1, Exercise 3.2 and In-Class Sprint 3.

## 1. Goal and scope

Build a developer-facing MCP audit server and a bounded QA agent, govern the monorepo with an `AGENTS.md` hierarchy
and CI gates, and write a sourced 2026 skills report.

Sources: Lab 6 slide 13 (Ex 2.1), slide 14 (Ex 2.2), slide 15 (Ex 3.1), slide 16 (Ex 3.2), slide 17 (Sprint 3),
slides 26-27 (Sprint 3 code contract), slide 18 (defense), slide 33 (rubric, last 50 points).

Data policy: unchanged. Test fixtures plant only fake, recognisable secrets (never a real key).

## 2. Legacy / unsafe -> modern

| # | Slide bullet | Unsafe pattern (reconstructed) | Modern fix | Proof |
|---|--------------|--------------------------------|------------|-------|
| L1 | Ex 2.1 - v2 SDK | `@modelcontextprotocol/sdk` (v1) with `server.tool(name, shape, cb)` | `@modelcontextprotocol/server` 2.x, `server.registerTool(name, { description, inputSchema, outputSchema }, handler)` with Zod 4 | `npm ls`; tool list test shows input/output schemas |
| L2 | Ex 2.1 - stdio discipline | `console.log` in a stdio server | Logs only through `console.error` (stderr) | Spawn test: every stdout line parses as JSON-RPC; scratch `console.log` turns it red |
| L3 | Ex 2.1 - error frames | `throw` on a bad path, crashing the process or the request | `{ isError: true, content: [{ type: 'text', text }] }` | Test: invalid input returns `isError`, server keeps serving |
| L4 | Ex 2.1 - Streamable HTTP | `app.listen(port)` on all interfaces, no Origin check | Bind `127.0.0.1`; foreign `Origin` -> 403; wrong `Host` rejected | Test: `server.address().address === '127.0.0.1'`; Origin test |
| L5 | Ex 2.2 - unbounded loop | Agent loop with no step limit, tools that write without approval | `ToolLoopAgent` with `stopWhen: isStepCount(20)` and `toolApproval` on the writing tool | Mock-model tests: stops at 20; no file written before approval |
| L6 | Sprint 3 - defects | Planted secret / clickable `<div>` not reported | `check_env_leaks`, `audit_wcag_buttons` return `structuredContent` and `isError: true` on findings | Fixture tests |

## 3. Spec conflicts and decisions

| ID | Conflict | Decision | Reason |
|----|----------|----------|--------|
| C1 | `homework/2` named the secret tool `scan_env_secrets`; Sprint 3 requires `check_env_leaks` | Register `check_env_leaks` (logic may be ported from `homework/2`, commit `173e882`) | Slide 17 names are what the grader looks for |
| C2 | Slide 17: a detected defect returns "structured JSON-RPC errors with `isError: true`"; MCP treats `isError` as a tool-level result, not a JSON-RPC error | When `findingCount > 0`, return `isError: true` **and** `structuredContent { findingCount, findings[] }` in a normal result | Keeps the protocol valid while meeting the slide; the host model still gets the data |
| C3 | Slide 14 names `ToolLoopAgent` "from AI SDK or Google GenAI SDK" and suggests `@google/genai` | `ToolLoopAgent` from `ai` 7.x with `@ai-sdk/google` for Gemini; tests use the mock model from `ai/test` | `ToolLoopAgent` exists only in the AI SDK; tests must not call a paid model |
| C4 | Slide 14 uses `isStepCount(20)`; `homework/2` used 15 | 20 | Follow the exercise slide |
| C5 | Slide 14 `toolApproval: { applyPatch: 'user-approval' }`: the key must equal a tool name | Name the writing tool `applyPatch` | No silent mismatch between the key and the tool |
| C6 | Node transport for Streamable HTTP lives outside `@modelcontextprotocol/server` | Check `@modelcontextprotocol/node` types in `node_modules` before use; prefer the SDK's own Host/Origin validation options if present | Rule: verify real `.d.ts` before calling an API |
| C7 | Slide 15 "60,000 production repositories" and Ex 3.2 figures | Every number is checked against a primary source in `SKILLS_2026.md`; unverifiable ones are marked `UNVERIFIED (slide claim)` | Ex 3.2 is graded on AI verification discipline |
| C8 | Slide 15 CI includes Playwright E2E; the app needs an API | E2E runs against `vite preview` with the API mocked by `page.route` | CI has no MongoDB, Firebase or Cloudinary credentials |
| C9 | Node version for CI | Node 24 LTS in GitHub Actions (Node 20 is end-of-life) | Local machine runs Node 26; CI uses the active LTS |
| C10 | Slide 17 asks for a "Playwright MCP snapshot audit"; an interactive chat session leaves no repeatable record | `tests/e2e/scripts/mcpSnapshot.ts` drives the same `@playwright/mcp@0.0.87` server over stdio and writes the snapshot plus checks to `screenshots/sprint3-feed-snapshot.md` | Same server as `.mcp.json`, but the result can be regenerated and reviewed in a diff |
| C11 | GitHub Actions majors in older examples are `@v4` | `actions/checkout@v7`, `actions/setup-node@v7`, `actions/upload-artifact@v7`, checked on each repository's releases page (2026-12-15) | Rule: verify current versions instead of copying old snippets |
| C12 | Live agent run needs a model a new Gemini key can use | Default `gemini-3.8-flash`, override with `GEMINI_MODEL`; key only in git-ignored `packages/mcp-audit-server/.env` | 2.5 models are served only to earlier users (audit B-E3-7) |

## 4. Acceptance criteria

| AC | Requirement | Criterion | Verification |
|----|-------------|-----------|--------------|
| AC-01 | v2 SDK | `@modelcontextprotocol/server` 2.x, no `@modelcontextprotocol/sdk` import | `npm ls`, `git grep` |
| AC-02 | stdio discipline | Spawned server: every stdout line is JSON-RPC; logs on stderr | spawn test + red scratch repro |
| AC-03 | Error frames | Invalid input -> `isError: true` text content; process stays up | test |
| AC-04 | HTTP binding | Listens on `127.0.0.1` only | test |
| AC-05 | Origin check | Foreign `Origin` -> 403; `http://localhost:5173` accepted | test |
| AC-06 | `check_env_leaks` | Finds a planted fake secret in source and a non-gitignored `.env`; values masked; `structuredContent` + `isError: true` | fixture test |
| AC-07 | `audit_wcag_buttons` | Finds `<div onClick>` without role/tabIndex/key handler and unnamed `<button>`; clean file -> `isError` absent | fixture test |
| AC-08 | Bounded agent | `ToolLoopAgent` stops after exactly 20 steps | mock-model test |
| AC-09 | Approval gate | `applyPatch` waits for approval; denied -> no file written | mock-model test |
| AC-10 | Browser QA servers | `.mcp.json` lists this server, `@playwright/mcp`, `chrome-devtools-mcp` | file + snapshot output |
| AC-11 | AGENTS.md hierarchy | Root + `apps/api`, `apps/web`, `packages/mcp-audit-server`; nearest file wins | files |
| AC-12 | CI gates | GitHub Actions: `npm ci`, typecheck, lint, unit tests, Playwright E2E; green run | run link |
| AC-13 | Skills report | Every slide figure has a source URL + access date or `UNVERIFIED`; 6 skills mapped to repo evidence | `SKILLS_2026.md` |
| AC-14 | Defense prep | Answers <= 60 s for the slide 18 questions | `DEFENSE_CHEATSHEET.md` |

## 5. Tasks

| ID | Task | Depends on | Status |
|----|------|------------|--------|
| T0 | This plan | - | done |
| T1 | Ex 2.1: MCP v2 stdio server with structured error frames; repro L2 | T0 | done |
| T2 | Ex 2.1: Streamable HTTP on 127.0.0.1 with Origin validation | T1 | done |
| T3 | Sprint 3: `check_env_leaks` and `audit_wcag_buttons` | T1 | done |
| T4 | Ex 2.2: bounded `ToolLoopAgent` with `applyPatch` approval; `.mcp.json` | T3 | done |
| T5 | Ex 3.1: `AGENTS.md` hierarchy | T1 | done |
| T6 | Ex 3.1: GitHub Actions CI + Playwright E2E | T5 | done |
| T7 | Ex 3.2: verified skills report + defense cheatsheet | - | done |
| T8 | Verification record and audit section `## Exercise 3` | T1-T7 | done |

## 6. Reused code

From `homework/2` (commit `173e882`): `packages/mcp-audit-server` tool logic, walker and agent wiring. Each reused file
is listed with what changed when its step lands.

| File on this branch | Source on `homework/2` | What changed |
|---------------------|------------------------|--------------|
| `src/walk.ts` | `src/walk.ts` | unchanged |
| `src/paths.ts` | `src/paths.ts` | `ToolInputError` added; message wording |
| `vitest.config.ts`, `tsconfig.json`, `tsconfig.build.json` | same files | `tsconfig.json` include list only |
| `src/tools/checkEnvLeaks.ts` | `src/tools/scanEnvSecrets.ts` | renamed for slide 17; rules rewritten (6 secret rules + non-ignored `.env` via `git check-ignore`), masking, allow marker, `isError` on findings |
| `src/tools/auditWcagButtons.ts` | same file | most logic rewritten: `clickable-div` needs role + tabIndex + key handler; `unnamed-button`; `structuredContent` |
| `src/agent/qaAgent.ts`, `src/agent/cli.ts` | same files | `isStepCount(15)` -> `isStepCount(20)`; model injected; `applyPatch` approval; MCP tools over HTTP |
| `test/helpers.ts`, `test/stdio.test.ts` | same files | adapted to the new tool set |
| not reused | `auditWcagRoute.ts`, `proposeA11yPatch.ts` | outside exercise scope (homework-only tools) |

## 7. Commit record

| Step | Commit message | Hash |
|------|----------------|------|
| 1 | `docs: plan exercise 3 mcp server, qa agent, governance and career data` | `fa5d6db` |
| 2 | `feat: mcp v2 stdio server with structured error frames` | `a9d4226` |
| 3 | `feat: streamable http transport bound to localhost with origin validation` | `13ca0a7` |
| 4 | `feat: check_env_leaks and audit_wcag_buttons tools for sprint 3` | `f780d15` |
| 5 | `feat: bounded qa toolloopagent with approval gate and browser qa servers` | `613ac89` |
| 6 | `docs: agents.md hierarchy for monorepo packages` | `3d3eae5` |
| 7 | `ci: github actions verification gates` | `6a1fb23` |
| 8 | `docs: verified 2026 web developer skills report` | `53f4309` |
| 9 | `docs: record exercise 3 verification and ai failure audit` | `a8d9b38` |
| 10 | `test: chrome-devtools-mcp trace and remaining verification evidence` | this commit |
