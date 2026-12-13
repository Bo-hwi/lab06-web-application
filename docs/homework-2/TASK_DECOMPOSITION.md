# Homework 2 — Task Decomposition

## 1. Goal and scope

Custom web-dev MCP server with three typed tools and a bounded, human-gated QA agent.

Sources: Lab 6 slide 20 (spec), slides 26, 27 and 31 (code contracts), slide 33 (rubric). Bonus slides 36–44 are out of scope.

## 2. Spec conflicts and decisions

| ID | Conflict | Decision | Reason |
|----|----------|----------|--------|
| C1 | Slide 20: `propose_a11y_patch` "generates a unified diff"; slide 31: it "applies modifications directly" | The tool only writes a `.patch` file to `.agent-patches/`; a human runs `git apply` | Keeps the mutating step reviewable; the source tree never changes without a person |
| C2 | Slide 27 tool key `applyPatch`; slide 20 requires `propose_a11y_patch` | Tool and approval key are both `propose_a11y_patch` | `toolApproval` matches by tool name; a mismatched key silently disables the gate |
| C3 | Slide 14 `isStepCount(20)`; slides 20/27 `isStepCount(15)` | 15 | Homework spec and rubric say 15 |
| C4 | Slide 27 model string `anthropic/claude-3-5-sonnet-20241022` | `@ai-sdk/google` with `QA_AGENT_MODEL` (default `gemini-flash-latest`) | Free AI Studio key; the slide's string needs an AI Gateway key and names a retired model |
| C5 | Slide 14 mentions `@google/genai`; `ToolLoopAgent` belongs to the AI SDK (`ai`) | AI SDK `ai@7` + `@ai-sdk/mcp` client | One SDK for agent loop, MCP tools and approvals |
| C6 | Slide 31 `page.accessibility.snapshot()` | `locator.ariaSnapshot()` + `@axe-core/playwright` (WCAG 2.2 AA tags) | The accessibility API is gone from Playwright 1.66 types |
| C7 | Slide 31 accepts any URL | Only `localhost`, `127.0.0.1`, `[::1]` over http(s) | Prevents the tool from being used as an SSRF proxy |
| C8 | Slide 17 `check_env_leaks` vs slide 20 `scan_env_secrets` | `scan_env_secrets` (homework name), plus `audit_wcag_buttons` from Sprint 3 | Homework spec takes precedence |

## 3. Requirements and acceptance criteria

| AC | Requirement | Criterion | Verification |
|----|-------------|-----------|--------------|
| AC-01 | MCP v2 SDK | `@modelcontextprotocol/server@2`, `registerTool` with Zod input and output schemas | tools/list test |
| AC-02 | scan_env_secrets | Detects planted Firebase key, private key, Mongo URI, Heroku URL; flags un-ignored `.env`; masks values | unit + protocol tests |
| AC-03 | audit_wcag_route | localhost only; axe WCAG 2.2 AA + ARIA snapshot; browser closed in `finally` | protocol test (SSRF), live run |
| AC-04 | propose_a11y_patch | Valid unified diff (`git apply --check` passes); refuses paths outside `apps/web/src`; source unchanged | unit tests |
| AC-05 | Structured output | Every success returns `structuredContent` matching `outputSchema` | protocol tests |
| AC-06 | Error frames | Expected failures return `isError: true`, process keeps running | protocol tests |
| AC-07 | stdio purity | stdout carries only JSON-RPC; logs on stderr | spawned-process test |
| AC-08 | Bounded loop | Agent stops at 15 steps even if the model never stops | mock-model test |
| AC-09 | Human approval | `propose_a11y_patch` never runs without approval; denied → not run; approved → runs once | mock-model tests |
| AC-10 | Governance | AGENTS.md documents tools, permissions, rules | review |

## 4. Tasks

| ID | Task | Depends on | Status | Evidence |
|----|------|------------|--------|----------|
| T0 | Plan and AGENTS.md MCP section | — | done | `41160cc` |
| T1 | MCP server with scan_env_secrets, audit_wcag_buttons, audit_wcag_route | T0 | done | `2477d45`, 18 tests |
| T2 | propose_a11y_patch and bounded QA agent with approval CLI | T1 | done | `92a439c`, 29 tests; fix `cc7dac3`, 30 tests |
| T3 | Verification, live runs, audit | T1, T2 | done | this commit |

## 5. Commit record

| # | Commit message | Hash |
|---|----------------|------|
| 1 | `docs: plan homework 2 mcp toolkit and agent safety` | `41160cc` |
| 2 | `feat: mcp v2 stdio server with secret, button and wcag route audits` | `2477d45` |
| 3 | `feat: approval-gated patch tool and bounded qa toolloopagent` | `92a439c` |
| 4 | `fix: create axe audit page from an explicit browser context` | `cc7dac3` |
| 5 | `docs: record homework 2 verification and ai failure audit` | this commit |

## 6. Completion criteria

- `npm run typecheck`, `npm run lint`, `npm test` pass for all workspaces.
- Every AC has evidence in `VERIFICATION.md` or is `NOT RUN` with a reason.
- Tests never call a real LLM (mock model from `ai/test`).
