# Homework 3 — Verification

Only output that was actually run is recorded here. Anything else is `NOT RUN` with a reason.

Branch `homework/3`, student's Windows machine (Node 26.12.1, npm 11.20.0). Final code commit: `7008e5e`.

## Automated checks (pasted from the student's terminal)

| Check | Command | Actual result | Commit | AC |
|-------|---------|---------------|--------|----|
| Web typecheck | `npm run typecheck -w apps/web` | `tsc --noEmit`: no errors | `ded0f91` | — |
| Web lint | `npx eslint apps/web --max-warnings=0` | no output | `ded0f91` | — |
| Web tests | `npm test -w apps/web` | `Test Files  11 passed (11)`, `Tests  68 passed (68)` | `ded0f91` | AC-01, AC-02, AC-03, AC-06 |
| API typecheck | `npm run typecheck -w apps/api` | `tsc -p tsconfig.json`: no errors | `a00daef` | — |
| API lint | `npx eslint apps/api --max-warnings=0` | no output | `a00daef` | — |
| API tests (in-memory MongoDB) | `npm test -w apps/api` | `Test Files  5 passed (5)`, `Tests  45 passed (45)` (includes `cors.test.ts (3 tests)`) | `a00daef` | AC-07 (CORS part) |
| API tests after the CORS fix | `npm test -w apps/api` | `Test Files  5 passed (5)`, `Tests  46 passed (46)` | `7008e5e` | AC-07 |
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
| Event visible in the Sentry dashboard | Done on production. `setTimeout(() => { throw new Error('HW3 Sentry production check') })` typed in the console of `/man-dan` produced issue **LAB06-WEB-1**: `Unhandled`, mechanism `auto.browser.browserapierrors.setTimeout`, `environment: production`, `transaction: /man-dan`, with a trace ID attached. Screenshot `screenshots/sentry-production-issue.png` (the client IP is masked) |

## Deploy and Lighthouse (AC-07, AC-08)

Live on 2026-12-24.

| Part | Where | Evidence |
|------|-------|----------|
| API | Render Blueprint from `render.yaml`, branch `homework/3`, Node.js v26.15.1. URL `https://lab06-api.onrender.com` | Render log: `MongoDB connected`, `API listening on http://localhost:10000`, `==> Your service is live` (`screenshots/render-api-live.png`). `GET /api/health` → `{"status":"ok"}` |
| Database | MongoDB Atlas cluster `lab5` (AWS Singapore, replica set, 3 nodes), non-SRV legacy URI, database `lab06`; Network Access `0.0.0.0/0` (Render free has no fixed IP) | the same URI connects from the student's machine: `OK connected` (this clears the homework 1 "Real MongoDB Atlas connection" not-run item; the TLS failure was specific to the older Lab 5 cluster) |
| Web | Vercel, root `apps/web`, production branch `homework/3`, URL `https://lab06-web-application-edxi.vercel.app` | deployment `Ready` (`screenshots/vercel-production-ready.png`) |
| Auth | Firebase authorized domain `lab06-web-application-edxi.vercel.app` | "Signed in as …" on production after Google sign-in |
| Full flow | sign in → signed upload to Cloudinary → post saved in Atlas → feed | post "ploy test" shown at 24 Dec 2026, 19:24, console clean (`screenshots/production-feed-post.png`) |
| SPA rewrite (`apps/web/vercel.json`) | reload on `/man-dan` | tracker page served, not 404 (`screenshots/production-man-dan-deep-link.png`) |
| CORS allow-list | only `CLIENT_ORIGIN` | the per-deployment preview URL `…-fm2gex9l4-…vercel.app` is refused: "No 'Access-Control-Allow-Origin' header" (`screenshots/cors-preview-origin-blocked.png`) |
| Lighthouse Accessibility | DevTools Lighthouse on the production home page | **100** (`screenshots/lighthouse-accessibility-production.png`). The student also reported 100 on the other form factor; only one screenshot was captured and it does not show the mode |

### Defect found only in production (audit B3-4)

With a real `VITE_SENTRY_DSN`, browser tracing added `sentry-trace` and `baggage` headers to API requests, and the CORS middleware rejected the preflight:

```
Access to fetch at 'https://lab06-api.onrender.com/api/v2/posts' from origin 'https://lab06-web-application-edxi.vercel.app' has been blocked by CORS policy: Request header field sentry-trace is not allowed by Access-Control-Allow-Headers in preflight response.
Access to fetch at 'https://lab06-api.onrender.com/api/v2/media/sign' from origin 'https://lab06-web-application-edxi.vercel.app' has been blocked by CORS policy: Request header field baggage is not allowed by Access-Control-Allow-Headers in preflight response.
```

Screenshot `screenshots/cors-sentry-headers-blocked.png`. Fixed in `7008e5e` (API 46 tests); after the Render redeploy the feed loaded and the post above was created.

### Dashboard-only settings (not in the repo)

| Service | Setting | Value | Reason |
|---------|---------|-------|--------|
| Vercel | Install Command | `cd ../.. && npm ci --include=dev` | the first build failed with `sh: line 1: tsc: command not found`; TypeScript lives in the root `package.json` of the workspace |
| Vercel | Build Command | `cd ../.. && npm run build -w apps/web` | build from the workspace root |
| Vercel | Node.js Version | 24.x | chosen during setup (Firebase 13 needs >= 24.12); CI and Render run Node 26 |
| Vercel | Production branch | `homework/3` | the default `main` holds only the scaffold |
| Vercel | `VITE_*` variables | API URL, Firebase, Pusher, Sentry DSN, sample rate 0.2 | baked in at build time |
| Render | secrets | `MONGODB_URI`, Firebase service account, Cloudinary, Pusher; `CLIENT_ORIGIN` = the Vercel production URL | `sync: false` in `render.yaml` |

Not done: Vercel preview deployments are not in the CORS allow-list or the Firebase authorized domains, so only the production URL works end to end.
