# Capstone matrix — S3T Pulse (slides 40-44)

There is no separate `s3t-pulse-capstone` repository. This page maps the capstone rubric to what exists in this repository and in the earlier labs. `NOT DONE` means that it does not exist here.

## Rubric (slide 44)

| Scorecard | Item | Status | Evidence |
|-----------|------|--------|----------|
| 1 Frontend | React 19 and strict types, no `any` | Done | `apps/web/src/main.tsx` (`createRoot`), `tsconfig.base.json`, ESLint `no-explicit-any: error` |
| 1 | Zod on API responses and form fields | Partly | Responses: `apps/web/src/api/client.ts`, `types/post.ts`. The upload form uses `lib/uploadRules.ts` without Zod; the API validates the same input with Zod |
| 1 | WCAG 2.2 AA, 44 px targets, Lighthouse accessibility at least 95 | Done | `tests/e2e/specs/a11y.spec.ts`; Lighthouse accessibility 100 on both pages (`A4.md`) |
| 2 Media and API | Zero RAM media | Partly | Evidence: signed direct upload (`lib/cloudinaryUpload.ts`, `routes/media.ts`). The avatar endpoint of homework 1 does buffer its file, to check the magic bytes |
| 2 | Express 5 async controllers, Mongoose 8 | Done | `apps/api/src/routes/posts.ts`, `models/Post.ts` |
| 2 | Firebase bearer guard, 401 | Done | `middleware/verifyFirebaseToken.ts`, `auth-and-validation.test.ts` |
| 3 Agents | WebMCP tools behind `requestUserInteraction` | NOT DONE here | Lab 5: `src/agent/draftAppealTool.js`, `consentBroker.js` |
| 3 | MCP Server v2 and `ToolLoopAgent` with `stopWhen` | Done | `packages/mcp-audit-server`, `qaAgent.test.ts` |
| 3 | Root `AGENTS.md` | Done | `AGENTS.md` |
| 4 CI and audit | GitHub Actions with Vitest and Playwright | Done | `.github/workflows/ci.yml` |
| 4 | Sentry error boundary and Core Web Vitals | Done | `lib/observability.ts`, `docs/homework-3/screenshots/sentry-production-issue.png` |
| 4 | `AI_FAILURE_AUDIT.md` | Done | `AI_FAILURE_AUDIT.md` |

Storyline features of slide 40:

| Feature | Status |
|---------|--------|
| Man Dan FC streak and second-from-bottom table (fictional sample fixtures) | Done: `/man-dan`, `apps/web/src/features/mandan` |
| Evidence feed with realtime updates | Done: `/` |
| Handcam reels at 60 fps, recoil HUD | NOT DONE here; Lab 5: `ReelsSection.jsx`, `RecoilTelemetryHud.jsx` |
| Atomic `$inc` petition counter | NOT DONE here; Lab 5: `server/routes/reels.js` (`$inc: { endorsements: 1 }`) |
| `/dossier/:id` route | NOT DONE |
| Matchday fan reaction feed | NOT DONE |

Production: <https://lab06-web-application-edxi.vercel.app> and <https://lab06-api.onrender.com/api/health> answered 200 on 2026-12-24. They run `homework/3`, without the bonus work.

## Synthesis matrix (slide 41)

Paths outside this repository are in the `lab02` to `lab05-web-application` repositories; Lab 1 is a local folder.

| Lab | Mastery | Earlier work | Module here |
|-----|---------|--------------|-------------|
| 1 | Semantic HTML, Grid, Flexbox | `index.html`, `styles.css` (landmarks, grid) | `App.tsx` landmarks, `styles.css`. `@container` drawer: NOT DONE |
| 2 | DOM, async, React foundations | `mini-react.js`, `js/sale` | `StoriesStrip.tsx`, client-side checks in `uploadRules.ts` |
| 3 | Hooks, lifecycles, CSS Modules | `PubgMatchTelemetry.jsx` (`AbortController`) | `useFeed.ts` aborts its request on unmount |
| 4 | React Router, form context, REST | Branches `hw1` (`GalleryRoutes.jsx`), `hw2-appeal-tribunal` (`formContext.js`), `hw4-card-swipe` (Express API) | `Root.tsx`, `apps/api/src/routes` |
| 5 | Split context, reels, WebMCP | `src/context`, `ReelsSection.jsx`, `src/agent` | Reducer state and Pusher only |
| 6 | Strict TypeScript, signed media, MCP v2, CI | — | This repository |

## Integrity penalty check (slide 44)

| Rule | Check | Result |
|------|-------|--------|
| Exposed credentials | `git grep -nE "AIza\|-----BEGIN\|mongodb(\+srv)?://[^<]\|herokuapp\|gridfs-stream"` | Matches are the rules in `AGENTS.md`, notes in `docs/` and the audit, the scanner's own patterns, and test values built at run time. No credential |
| Credentials in history | `git log --all -p -G` for Google keys, private keys, OAuth secrets and `sk-` keys | No match |
| Dead Heroku URLs, `gridfs-stream` | Same `git grep` | Mentioned as forbidden only |
| Mutating agent tools | `propose_a11y_patch` is the only one | Needs `user-approval` in the agent, is absent from the HTTP endpoint, and never edits source |

## Plan for a real capstone (slide 43)

| Milestone | Work |
|-----------|------|
| M1, days 1-3 | New monorepo from this one; split context; `/dossier/:id`; `@container` drawer |
| M2, days 4-7 | Port the Lab 5 reels to TypeScript with signed video upload; `$inc` petition endpoint with a unique signature per user; change stream to Pusher |
| M3, days 8-11 | Port the Lab 5 WebMCP tools and consent dialog, `llms.txt`; keep the MCP server and its approval gate |
| M4, days 12-14 | Enforce the CSP, connect Postgres, E2E for all flows, Sentry, final audit |
