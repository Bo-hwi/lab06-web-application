# Exercise 3 - Verification

Only output run on the student's machine (Windows, PowerShell 5.1, Node 26.12.1, npm 11.20.0) and pasted, or a file
generated there, is recorded as evidence. Two rows are labelled differently: the CI run was read by the assistant
through GitHub's public API, and the reproduction of a few legacy patterns was also seen in the assistant's sandbox
(Linux, Node 22). Anything else is `NOT RUN` with a reason.

Branch `exercise/3`. Runs on 2026-12-15.

## Automated checks

| Check | Command / action | Actual result (pasted) | AC |
|-------|------------------|------------------------|----|
| API tests | `npm test` at `613ac89` | `Test Files  5 passed (5)`, `Tests  50 passed (50)` | regression |
| Web tests | same run | `Test Files  13 passed (13)`, `Tests  61 passed (61)` | regression |
| MCP server tests | same run | `Test Files  7 passed (7)`, `Tests  39 passed (39)`; slowest: "writes only JSON-RPC frames to stdout and diagnostics to stderr 1532ms" | AC-01 - AC-09 |
| Typecheck (4 workspaces) | `npm run typecheck` at `6a1fb23` | `@lab06/api`, `@lab06/web`, `@lab06/mcp-audit-server`, `@lab06/e2e` complete with no errors | all |
| Lint | `npm run lint` at `6a1fb23` | `eslint . --max-warnings=0` completes with no output | all |
| E2E | `npm run test:e2e` at `6a1fb23` | `Running 2 tests using 2 workers` · `✓ … toggles Like with aria-pressed (2.2s)` · `✓ … shows an accessible error when the feed request fails (1.1s)` · `2 passed (11.8s)` | AC-12 |
| Self-audit | `npm run audit:self -w packages/mcp-audit-server` at `53f4309` pre-commit | `check_env_leaks: scanned 121 files, 0 finding(s)` · `audit_wcag_buttons: scanned 7 files, 0 finding(s)` · `self-audit-exit=0` | AC-06, AC-07 |
| SDK generation | `npm ls` for the MCP packages (step 2) | only `@modelcontextprotocol/server@2.5.0`; no `@modelcontextprotocol/sdk` | AC-01 |
| CI on GitHub | push of `6a1fb23` | Run https://github.com/Bo-hwi/lab06-web-application/actions/runs/49467596789, job `verify`: `completed` / `success`, 05:01:16Z - 05:02:27Z. All steps `success` (checkout@v7, setup-node@v7, `npm ci`, typecheck, lint, tests, self-audit, Playwright install, E2E); "Upload Playwright report" `skipped` (runs only on failure). **Read by the assistant via `api.github.com`, not pasted** | AC-12 |
| CI on GitHub, final commit | push of `a8d9b38` | Screenshot `screenshots/ci-green.png` (taken by the student): run #3 "docs: record exercise 3 verification and ai failure audit", Status `Success`, total duration `1m 22s`, job `verify` `1m 18s`; job summary shows Vitest `5 passes` / `50 passes`, `13 passes` / `61 passes`, `7 passes` / `39 passes` | AC-12 |
| Playwright MCP snapshot | `npm run snapshot:mcp -w @lab06/e2e` (step 9) | Generated file `docs/exercise-3/screenshots/sprint3-feed-snapshot.md` (timestamp in its header). Checks: feed region present, 2 articles, every button named, no clickable generic element, Like becomes `[pressed]` after `browser_click`, no console errors. Re-run after the shared `feedServer.ts` refactor: 6 `PASS`, `buttons=12 unnamed=0` | AC-10, slide 17 |
| chrome-devtools-mcp performance traces | `npm run trace:mcp -w @lab06/e2e` | `LCP=171 ms CLS=0.01 INP=29 ms`; full server output in `screenshots/sprint3-perf-trace.md` (LCP breakdown: TTFB 5 ms, render delay 165 ms; INP from a Like `click` sent through MCP). Lab data, one run, CPU throttling 1x, CrUX lookup disabled | AC-10 |
| Regression after the trace script | `npm run typecheck`; `npm run lint`; `npm test -w packages/mcp-audit-server` | 4 workspaces typecheck clean; lint no output; `Tests  39 passed (39)` | all |

## Legacy reproductions (red, then deleted)

Run from uncommitted scratch files, deleted afterwards.

| ID | Legacy defect | Scratch | Output (pasted) | Fixed in |
|----|---------------|---------|-----------------|----------|
| L2 | `console.log` in a stdio MCP server | scratch test in `packages/mcp-audit-server/test/` (deleted) | `AssertionError: non-JSON stdout line: [mcp-audit-server] ready …` · `Tests 1 failed` | `a9d4226` |
| L4 | `listen(port)` on all interfaces, no Origin check | scratch test in `packages/mcp-audit-server/test/` (deleted) | `bound address: expected '::' to be '127.0.0.1'` · `foreign Origin: expected 200 to be 403` | `13ca0a7` |
| L5 | Agent tool writes without approval | `packages/mcp-audit-server/test/__legacy_agent.test.ts` | `AssertionError: patch files written without approval: expected [ 'a.tsx-1797309749556.patch' ] to deeply equal []` · `Tests 1 failed (1)` | `613ac89` |
| E2E | Like button without `aria-pressed` | `aria-pressed={liked}` removed from `EvidencePostCard.tsx`, restored with `git checkout` | `Error: expect(locator).toHaveAttribute(expected) failed` · `Expected: "false"` · `Received: ""` · `1 failed` · `1 passed (13.2s)` | `6a1fb23` (test) |
| S26 | Slide 26 sample tool (`->` arrow, `catch (err: any)`) | `packages/mcp-audit-server/src/__legacy_slide26.ts` (step 9) | see step 9 output: `Parsing error: Expression expected`, then after fixing the arrow `Unexpected any. Specify a different type  @typescript-eslint/no-explicit-any` | `f780d15` (real tool) |
| FAV | Missing favicon, 404 logged as console error | first `snapshot:mcp` run before the fix (assistant sandbox) | `[ERROR] Failed to load resource: the server responded with a status of 404 (Not Found) @ http://127.0.0.1:4174/favicon.ico:1` | this commit (`apps/web/index.html`) |

## Test count per step

| Step | Commit | MCP server tests |
|------|--------|------------------|
| 5 | `613ac89` | `Test Files 7 passed (7)`, `Tests 39 passed (39)` (pasted) |
| 7 | `6a1fb23` | unchanged; E2E `2 passed` added (pasted) |

Steps 2-4 were verified on the student's machine before each commit. Their counts are not repeated here, because the
pasted outputs for those steps were not kept verbatim in this record.

## Not run

| Item | Reason |
|------|--------|
| QA agent against a real Gemini model (`npm run agent`) | Not run yet: needs the student's own Gemini API key in the git-ignored `packages/mcp-audit-server/.env`. Behaviour is covered by mock-model tests (`isStepCount(20)` stop, approval gate, denial writes nothing). Default model changed to `gemini-3.8-flash` (audit B-E3-7) |
| Interactive MCP session in Claude desktop through `.mcp.json` | The snapshot was taken by a scripted MCP client (`tests/e2e/scripts/mcpSnapshot.ts`) driving the same `@playwright/mcp@0.0.87` server, so the result is repeatable |
| Live Cloudinary / Firebase / Atlas in CI | Deliberately not done: it would require real secrets in GitHub; the lab forbids real secrets outside git-ignored `.env` files. CI has no credentials. The live upload was verified manually in exercise 2 (`docs/exercise-2/VERIFICATION.md`) |

## Sprint 3 checklist (slide 17)

| Requirement | Evidence |
|-------------|----------|
| Custom TypeScript MCP server on `@modelcontextprotocol/server` + Zod 4 with `check_env_leaks` and `audit_wcag_buttons` | `packages/mcp-audit-server/src/server.ts`, `f780d15` |
| Planted secret / unlabelled button detected, `isError: true` | `test/checkEnvLeaks.test.ts`, `test/auditWcagButtons.test.ts` (fixture tests) |
| `structuredContent` output | `outputSchema` on every tool; `test/server.test.ts` |
| Root `AGENTS.md` with setup, lint, PR rules | `AGENTS.md` + 3 package files, `3d3eae5` |
| Playwright MCP snapshot audit of the Sprint 1 feed | `screenshots/sprint3-feed-snapshot.md` |
| Local CI passing before defense | rows above + CI run link |
| Aligned with slides 26-27 contracts | `registerTool`, stderr-only logs, `isError`, 127.0.0.1 + Origin 403, `ToolLoopAgent` + `toolApproval`. Deviations: `isStepCount(20)` (slide 14) instead of 15 (slide 27), see TASK_DECOMPOSITION C4 |
