# Homework 3 — Verification

Only output that was actually run is recorded here. Anything else is `NOT RUN` with a reason.

Branch `homework/3`, student's Windows machine (Node 26.12.1, npm 11.20.0). Final code commit: `a00daef`.

## Automated checks (pasted from the student's terminal)

| Check | Command | Actual result | Commit | AC |
|-------|---------|---------------|--------|----|
| Web typecheck | `npm run typecheck -w apps/web` | `tsc --noEmit`: no errors | `ded0f91` | — |
| Web lint | `npx eslint apps/web --max-warnings=0` | no output | `ded0f91` | — |
| Web tests | `npm test -w apps/web` | `Test Files  11 passed (11)`, `Tests  68 passed (68)` | `ded0f91` | AC-01, AC-02, AC-03, AC-06 |
| API typecheck | `npm run typecheck -w apps/api` | `tsc -p tsconfig.json`: no errors | `a00daef` | — |
| API lint | `npx eslint apps/api --max-warnings=0` | no output | `a00daef` | — |
| API tests (in-memory MongoDB) | `npm test -w apps/api` | `Test Files  5 passed (5)`, `Tests  45 passed (45)` (includes `cors.test.ts (3 tests)`) | `a00daef` | AC-07 (CORS part) |
| MCP server tests | `npm test` (root) | `Test Files  7 passed (7)`, `Tests  30 passed (30)`, including `auditWcagRoute.live.test.ts` in real Chromium | `3d65b3b` | — |
| E2E typecheck | `npm run typecheck -w tests/e2e` | `tsc --noEmit`: no errors | `9079260` | — |

Root-level `npm run typecheck; npm run lint` were run before `dd98891`, but the top of that output was not captured. The same steps passed in CI (below).

### Test growth per commit

| Commit | Web tests | Added |
|--------|-----------|-------|
| `173e882` (homework 2) | 44 | — |
| `3c1e4d6` domain logic | 59 | `mandan.test.ts (15 tests)` |
| `d03fdd3` tracker route | 65 | `TrackerPage.test.tsx (6 tests)` |
| `ded0f91` Sentry | 68 | `observability.test.tsx (3 tests)` |

## E2E: red, then green (AC-04)

### Red at `9079260` (before the fix)

```
Running 7 tests using 4 workers

  ✘  1 [chromium] › specs\feed.spec.ts:34:3 › evidence feed › has no serious or critical WCAG violations (3.5s)
  ✓  2 [chromium] › specs\feed.spec.ts:24:3 › evidence feed › is keyboard reachable: Tab reaches the Like button (1.4s)
  ✓  3 [chromium] › specs\feed.spec.ts:10:3 › evidence feed › renders posts from the API (971ms)
  ✓  4 [chromium] › specs\feed.spec.ts:16:3 › evidence feed › Like is a real toggle button with aria-pressed (2.6s)
  ✓  5 [chromium] › specs\tracker.spec.ts:9:3 › Man Dan FC tracker › is reachable from the main navigation (1.5s)
  ✓  6 [chromium] › specs\tracker.spec.ts:16:3 › Man Dan FC tracker › deep link shows the streak and the second-from-bottom row (403ms)
  ✓  7 [chromium] › specs\tracker.spec.ts:25:3 › Man Dan FC tracker › has no serious or critical WCAG violations (1.7s)

    - Array []
    + Array [
    +   "label-content-name-mismatch: Elements must have their visible text as part of their accessible name",
    + ]

  1 failed
  6 passed (11.5s)
```

The violation is the Verify button: its `aria-label` did not contain its visible text (WCAG 2.5.3 Label in Name). The homework 1 Lighthouse runs scored 100 and did not flag it. See audit entry B3-1.

### Green at `3d65b3b` (after the fix)

```
Running 7 tests using 4 workers

  ✓  1 [chromium] › specs\feed.spec.ts:24:3 › evidence feed › is keyboard reachable: Tab reaches the Like button (1.4s)
  ✓  2 [chromium] › specs\feed.spec.ts:16:3 › evidence feed › Like is a real toggle button with aria-pressed (1.6s)
  ✓  3 [chromium] › specs\feed.spec.ts:34:3 › evidence feed › has no serious or critical WCAG violations (2.5s)
  ✓  4 [chromium] › specs\feed.spec.ts:10:3 › evidence feed › renders posts from the API (904ms)
  ✓  5 [chromium] › specs\tracker.spec.ts:16:3 › Man Dan FC tracker › deep link shows the streak and the second-from-bottom row (758ms)
  ✓  6 [chromium] › specs\tracker.spec.ts:9:3 › Man Dan FC tracker › is reachable from the main navigation (875ms)
  ✓  7 [chromium] › specs\tracker.spec.ts:25:3 › Man Dan FC tracker › has no serious or critical WCAG violations (1.6s)

  7 passed (11.1s)
```

Note: commit `1387e21` is red for the wrong reason (missing `@axe-core/playwright`, audit B3-2). The meaningful red state is `9079260`.

## CI (AC-05)

Workflow `.github/workflows/ci.yml`: `npm ci`, typecheck, lint, Vitest, Playwright install, E2E with axe, report upload on failure. No secrets are used; the E2E build sets every `VITE_*` value to empty and mocks the API with `page.route`.

| Run ID | Commit | Conclusion |
|--------|--------|------------|
| 51411702311 | `dd98891` | success |
| 51413087404 | `ded0f91` | success |
| 51415887748 | `a00daef` | success |

Source: GitHub REST API `GET /repos/Bo-hwi/lab06-web-application/actions/runs?branch=homework/3`, read on 2026-12-24. Runs: https://github.com/Bo-hwi/lab06-web-application/actions

## Observability (AC-06)

| Check | Result |
|-------|--------|
| No Sentry without a DSN; with a DSN, browser tracing and trace headers only for localhost and our API | `observability.test.tsx`: "does nothing without a DSN", "initialises Sentry with browser tracing and our API as the only extra trace target" (passed) |
| Error boundary renders an accessible fallback | `observability.test.tsx`: "announces the failure and offers a reload" (passed) |
| Test error button only in development | `{import.meta.env.DEV && <DevErrorButton />}`; Vite removes the branch from the production build |
| Event visible in the Sentry dashboard | `NOT RUN`: no Sentry project or DSN was created for this homework |

## Deploy and Lighthouse (AC-07, AC-08)

| Check | Result |
|-------|--------|
| Web on Vercel with SPA rewrite (`apps/web/vercel.json`) | `NOT RUN`: config committed, no Vercel project created |
| API on Render with `/api/health` check (`render.yaml`) | `NOT RUN`: config committed, no Render service created; MongoDB Atlas is unreachable from this machine (TLS failure, see homework 1) |
| CORS limited to the web origin | unit-tested (`cors.test.ts`, 3 tests); not exercised against a live origin |
| Lighthouse Accessibility >= 95 on the deployed site | `NOT RUN`: no deployment. Accessibility is covered instead by the axe WCAG 2.2 AA gate in E2E (7 passed) |
