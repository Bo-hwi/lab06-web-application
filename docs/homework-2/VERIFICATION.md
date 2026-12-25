# Homework 2 — Verification

Only output that was actually run and pasted is recorded here.

Verified at `cc7dac3`, branch `homework/2`, on the student's Windows machine (Node 26.12.1).

## Automated checks

| Check | Command | Actual result (pasted) | AC |
|-------|---------|------------------------|----|
| Strict typecheck, 3 workspaces | `npm run typecheck` | `@lab06/api`, `@lab06/web`, `@lab06/mcp-audit-server`: no errors | — |
| Lint | `npm run lint` | `eslint . --max-warnings=0`: no output | — |
| All tests | `npm test` | api `Tests  42 passed (42)`; web `Tests  44 passed (44)`; mcp-audit-server `Test Files  7 passed (7)`, `Tests  30 passed (30)` | AC-01 – AC-09 |

### What the 30 MCP tests cover

| AC | Tests |
|----|-------|
| AC-01, AC-05 | `tools/list` returns 4 tools, each with object `inputSchema` and `outputSchema`; `scan_env_secrets`, `audit_wcag_buttons`, `audit_wcag_route` have `readOnlyHint: true`, `propose_a11y_patch` has `readOnlyHint: false`, `destructiveHint: false` |
| AC-02 | planted Firebase key, private key block, `mongodb+srv://user:pass@`, Heroku URL detected with masked previews; un-ignored `.env` flagged, ignored one not; `node_modules`/`dist` skipped; clean repo → 0 |
| AC-03 | real Chromium on a fixture page reports `button-name` and `image-alt` and returns an ARIA snapshot; `http://169.254.169.254/...` rejected with `isError` before any browser starts |
| AC-04 | clickable `<div>` and its matching `</div>` become `<button type="button">`; patch passes `git apply --check` and applies; `../../.env`, `apps/api/...` and `apps/web/src/../../../x.tsx` refused; source file unchanged |
| AC-06 | path outside the repo and non-local URL return `isError: true` through the protocol, server keeps serving |
| AC-07 | spawned server answers `initialize` + `tools/list`; every stdout line parses as JSON; readiness log only on stderr |
| AC-08 | mock model that always calls a tool → exactly 15 steps |
| AC-09 | `propose_a11y_patch` call → `tool-approval-request`, tool not executed; denied → 0 executions; approved → 1; agent creation fails if the gated tool is missing |

## Live runs

| Check | Command | Actual result (pasted) |
|-------|---------|------------------------|
| scan_env_secrets on this repo | `npx tsx .agent-patches/live-check.ts` | `scan_env_secrets: scannedFiles=90 findingCount=0` (the real `.env` files exist and are git-ignored, so they are not flagged) |
| audit_wcag_buttons on the web app | same | `audit_wcag_buttons: scannedFiles=7 violationCount=0` |
| Chromium for Playwright | `npx playwright install chromium` | Chrome for Testing 160.0.8195.19 and Chrome Headless Shell downloaded (`chromium-1259`) |
| audit_wcag_route, first live attempt | same, before `cc7dac3` | `audit_wcag_route failed: Please use browser.newContext()` (defect B2-1, fixed in `cc7dac3`) |

## Bug reproductions (red, then restored)

| Defect | Reproduction | Red output (pasted) | After restore |
|--------|--------------|---------------------|---------------|
| `maxSteps` (slide 29 #3) | variant copied into `qaAgent.ts` | `error TS2353: ... 'maxSteps' does not exist in type 'ToolLoopAgentSettings<never, ToolSet, Context, never>'` | typecheck clean; `git status --short` empty |
| `page.accessibility.snapshot()` (slide 31) | variant copied into `auditWcagRoute.ts` | `error TS2339: Property 'accessibility' does not exist on type 'Page'` | same |

## Completed later, 2026-12-25

These items were open when homework 2 was submitted. They were run on the student's machine from `bonus/advanced`. The page was the production build at `http://localhost:4173/` with the API on an in-memory MongoDB.

| Item | Actual result |
|------|---------------|
| QA agent against a real LLM | `src/agent/cli.ts` with `gemini-3.5-flash-lite`: exit 0, `(steps used: 2)`. It called `scan_env_secrets` (1 finding, the placeholder on line 20 of this file) and `audit_wcag_buttons` (0 violations), and requested no write. Its report also says "git history", which the tool does not scan |
| `audit_wcag_route` against the running evidence feed | `violationCount: 0`, ARIA snapshot returned |
| `@playwright/mcp@0.0.87` | 25 tools; `browser_navigate` and `browser_snapshot` returned the feed's accessibility tree |
| `chrome-devtools-mcp@1.16.0` | 37 tools; `navigate_page` and `take_snapshot` returned the same page |

The MCP servers have the versions pinned in `.mcp.json` and ran headless. The host was a script using `@modelcontextprotocol/client`, not a desktop application.

The agent's first runs used `gemini-3.8-flash`. One gave no answer within 110 s and the next was refused: the free tier allows 20 requests per day for that model. `QA_AGENT_MODEL` selects another one.

## Rubric checklist (slide 33, agent block)

| Rubric item | Status |
|-------------|--------|
| Functional MCP Server v2 built with `@modelcontextprotocol/server` | done — 4 tools, `registerTool`, Zod input/output schemas, stdio |
| ToolLoopAgent with explicit `stopWhen: isStepCount(15)` | done — tested |
| Enforced `toolApproval` for mutating operations | done — `propose_a11y_patch: 'user-approval'`, tested; tool itself never edits source |
| Clean Playwright MCP integration | done — own Playwright + axe tool tested in a real browser; `@playwright/mcp` driven by a scripted MCP client (see above) |
| Standardized root AGENTS.md | done — stack, pipeline, forbidden patterns, MCP tool permissions |
