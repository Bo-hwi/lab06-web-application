# Homework 2 — Verification

Only output that was actually run and pasted is recorded here. Anything else is `NOT RUN` with a reason.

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

## Not run

| Item | Reason |
|------|--------|
| QA agent against a real LLM (`npm run agent -w packages/mcp-audit-server`) | Gemini key was exposed in chat during setup and must be replaced before use; agent behaviour (15-step bound, approval gate) is covered by mock-model tests |
| `audit_wcag_route` against the running homework 1 page | the web dev server was not running during the live check (`net::ERR_CONNECTION_REFUSED`); the tool is verified in a real browser by `auditWcagRoute.live.test.ts` |
| Playwright MCP `browser_snapshot` / Chrome DevTools MCP from an MCP host | needs an MCP-capable host (Claude Desktop, VS Code); configuration provided in `.mcp.json` |

## Rubric checklist (slide 33, agent block)

| Rubric item | Status |
|-------------|--------|
| Functional MCP Server v2 built with `@modelcontextprotocol/server` | done — 4 tools, `registerTool`, Zod input/output schemas, stdio |
| ToolLoopAgent with explicit `stopWhen: isStepCount(15)` | done — tested |
| Enforced `toolApproval` for mutating operations | done — `propose_a11y_patch: 'user-approval'`, tested; tool itself never edits source |
| Clean Playwright MCP integration | partial — own Playwright + axe tool tested in a real browser; `@playwright/mcp` configured in `.mcp.json`, not run from a host |
| Standardized root AGENTS.md | done — stack, pipeline, forbidden patterns, MCP tool permissions |
