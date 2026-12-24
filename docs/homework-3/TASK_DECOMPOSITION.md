# Homework 3 — Task Decomposition

## 1. Goal and scope

Man Dan FC losing-streak and relegation tracker, automated CI quality gate, Sentry observability, and a production deploy.

Sources: Lab 6 slide 21 (spec), slide 32 (code contract), slide 33 (rubric). Bonus slides 36–44 are out of scope.

Data policy: **Man Dan FC is treated as a fictional club.** Every match, table row and fan reaction is a fictional sample and the UI says so ("Fictional sample fixtures"). No result is attributed to a real club.

## 2. Spec conflicts and decisions

| ID | Conflict | Decision | Reason |
|----|----------|----------|--------|
| C1 | Slide 32 CI uses `node-version: 20` | Node 26 (same major as local) | Node 20 is end-of-life (April 2026); Firebase 13 requires Node >= 24.12 |
| C2 | Slide 32 CI runs `npx playwright test` without starting the app | `webServer` in `playwright.config.ts` builds the web app and serves it with `vite preview`; API calls are mocked with `page.route` | E2E needs a running app; mocks keep CI free of secrets |
| C3 | Slide 32 `tracePropagationTargets` points at `api.s3t-lab6.uit.edu.vn`, a domain this project does not own | `localhost` plus the deployed API from `VITE_API_BASE_URL` | Trace headers must only reach our own API |
| C4 | Slide 32 `trackCoreWebVitals` + `Sentry.setMeasurement` | Removed; `browserTracingIntegration()` records LCP, CLS and INP on page-load spans | The manual helper only works inside an active span and duplicates built-in behaviour |
| C5 | Slide 32 `tracesSampleRate: 1.0` | `VITE_SENTRY_TRACES_SAMPLE_RATE`, default 0.2 | 100% sampling is for demos; it burns the free quota under "matchday traffic" |
| C6 | Slide 34 asks for React Router v7; npm `latest` is v8 | `react-router@7` (imports from `react-router`) | Lab contract |
| C7 | Deployed web (Vercel) and API (Render) are different origins | Explicit CORS allow-list from `CLIENT_ORIGIN`, no wildcard | The API accepts bearer tokens |
| C8 | Second-from-bottom with tied points | Rank by points, goal difference, goals scored, then team name | Deterministic and testable; mirrors common league rules |

## 3. Requirements and acceptance criteria

| AC | Requirement | Criterion | Verification |
|----|-------------|-----------|--------------|
| AC-01 | Losing streak | Counts consecutive losses ending at the latest played match; draw or win resets; postponed ignored; input order irrelevant | Vitest edge cases |
| AC-02 | Standings | Points → GD → GF → name; second-from-bottom null for < 2 teams; position delta | Vitest |
| AC-03 | Tracker page | `/man-dan` route; streak with `aria-live`; `<table>` with `<caption>` and `scope`; danger row marked with text, not only colour; fan reaction stories | RTL + E2E |
| AC-04 | E2E | Feed and tracker flows against the production build; axe finds no serious/critical WCAG 2.2 AA violations | Playwright |
| AC-05 | CI | Push and PR run typecheck, lint, unit tests, Playwright E2E; report uploaded on failure; no secrets | GitHub Actions run |
| AC-06 | Observability | Sentry only with a DSN; browser tracing; error boundary with accessible fallback; test error in dev only | Vitest + Sentry dashboard |
| AC-07 | Deploy | Web on Vercel (SPA rewrite), API on Render (health check), CORS limited to the web origin | live URLs |
| AC-08 | Accessibility | Lighthouse Accessibility >= 95 on the deployed site | Lighthouse |

## 4. Tasks

| ID | Task | Depends on | Status | Evidence |
|----|------|------------|--------|----------|
| T0 | Plan | — | done | this file |
| T1 | Streak and standings domain logic with tests | T0 | done | `mandan.test.ts` (15) |
| T2 | Tracker route, router, fan reactions | T1 | done | `TrackerPage.test.tsx` (6) |
| T3 | Playwright E2E (written first; expected to expose defects) | T2 | done | red: 6 passed, 1 failed (`label-content-name-mismatch`) |
| T4 | Fix defects found by E2E | T3 | done | 7 passed |
| T5 | GitHub Actions quality gate | T4 | done | CI runs green |
| T6 | Sentry error and Web Vitals observability | T2 | done | `observability.test.tsx` (3) |
| T7 | CORS + deploy config (Vercel, Render) | T5 | done | `cors.test.ts` (3) |
| T8 | Deploy, Lighthouse, Sentry evidence, verification and audit | all | done | Render + Vercel live, Sentry issue LAB06-WEB-1, Lighthouse Accessibility 100 on production |

## 5. Commit record

| # | Commit message | Hash |
|---|----------------|------|
| 1 | `docs: work in progress homework 3 notes` (this plan) | `4e795ac` |
| 2 | `feat: man dan fc streak and standings domain logic` | `3c1e4d6` |
| 3 | `feat: man dan fc tracker route with react router 7` | `d03fdd3` |
| 4 | `test: playwright e2e for feed and tracker with axe wcag gate (red)` | `1387e21` |
| 4b | `build: pin e2e dev dependencies so the axe gate runs` (audit B3-2) | `9079260` |
| 5 | `fix: make verify button visible text its accessible name (wcag 2.5.3)` | `3d65b3b` |
| 6 | `ci: quality gate with typecheck, lint, vitest and playwright axe` | `dd98891` |
| 7 | `feat: sentry error boundary and browser tracing behind env config` | `ded0f91` |
| 8 | `feat: cors allow-list and vercel plus render deploy config` | `a00daef` |
| 9 | `docs: record homework 3 verification and ai failure audit` | `e5c19de` |
| 10 | `chore: trigger vercel production deploy` (empty) | `4e0f7be` |
| 11 | `fix: allow sentry tracing headers through the cors preflight` (audit B3-4) | `7008e5e` |
| 12 | `docs: record homework 3 production deploy evidence` | this commit |

## 6. Completion criteria

- `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e` pass locally; CI green on GitHub.
- No secret in the repo or the client bundle; Sentry DSN and `VITE_*` values set only in Vercel/Render settings.
- Every AC has evidence in `VERIFICATION.md` or is `NOT RUN` with a reason.
