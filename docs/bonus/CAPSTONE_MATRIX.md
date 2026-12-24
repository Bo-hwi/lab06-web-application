# Capstone matrix — S3T Pulse (slides 40-44)

There is no separate `s3t-pulse-capstone` repository. This page maps the capstone rubric to what exists in this repository and in the earlier labs. The storyline features are on branch `feature/capstone`.

## Rubric (slide 44)

| Scorecard | Item | Status | Evidence |
|-----------|------|--------|----------|
| 1 Frontend | React 19 and strict types, no `any` | Done | `apps/web/src/main.tsx` (`createRoot`), `tsconfig.base.json`, ESLint `no-explicit-any: error` |
| 1 | Zod on API responses and form fields | Partly | Responses: `apps/web/src/api/client.ts`, `types/post.ts`. The upload form uses `lib/uploadRules.ts` without Zod; the API validates the same input with Zod |
| 1 | WCAG 2.2 AA, 44 px targets, Lighthouse accessibility at least 95 | Done | `tests/e2e/specs/a11y.spec.ts`; Lighthouse accessibility 100 on both pages (`A4.md`) |
| 2 Media and API | Zero RAM media | Partly | Evidence: signed direct upload (`lib/cloudinaryUpload.ts`, `routes/media.ts`). The avatar endpoint of homework 1 does buffer its file, to check the magic bytes |
| 2 | Express 5 async controllers, Mongoose 8 | Done | `apps/api/src/routes/posts.ts`, `models/Post.ts` |
| 2 | Firebase bearer guard, 401 | Done | `middleware/verifyFirebaseToken.ts`, `auth-and-validation.test.ts` |
| 3 Agents | WebMCP tools behind `requestUserInteraction` | Done | `apps/web/src/agent`: `sign_petition` sends nothing before a click on Approve (`agent.test.tsx`, `capstone.spec.ts`), `public/llms.txt`. Tested with a stand-in for `document.modelContext`, not with a real browser agent |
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
| Handcam reels at 60 fps, recoil HUD | Partly: `/reels` plays a synthetic SAMPLE clip and measures its real playback rate (59 fps in one local run). There is no real handcam footage and no video upload |
| Atomic `$inc` petition counter | Done: `apps/api/src/tallies.ts`, one vote per user through a unique index; 40 parallel signers lose nothing (`tallies.db.test.ts`) |
| `/dossier/:id` route | Done: `apps/web/src/features/dossier`, sourced statements only |
| Matchday fan reaction feed | Done as live counts: `FanReactions.tsx`. MongoDB change stream to Pusher: `tallyStream.ts` |

Production: <https://lab06-web-application-edxi.vercel.app> and <https://lab06-api.onrender.com/api/health> answered 200 on 2026-12-24. They run `homework/3`, without the bonus and capstone work.

## Synthesis matrix (slide 41)

Paths outside this repository are in the `lab02` to `lab05-web-application` repositories; Lab 1 is a local folder.

| Lab | Mastery | Earlier work | Module here |
|-----|---------|--------------|-------------|
| 1 | Semantic HTML, Grid, Flexbox | `index.html`, `styles.css` (landmarks, grid) | `App.tsx` landmarks, `styles.css`. `@container` drawer in `DossierPage.tsx` |
| 2 | DOM, async, React foundations | `mini-react.js`, `js/sale` | `StoriesStrip.tsx`, client-side checks in `uploadRules.ts` |
| 3 | Hooks, lifecycles, CSS Modules | `PubgMatchTelemetry.jsx` (`AbortController`) | `useFeed.ts` aborts its request on unmount |
| 4 | React Router, form context, REST | Branches `hw1` (`GalleryRoutes.jsx`), `hw2-appeal-tribunal` (`formContext.js`), `hw4-card-swipe` (Express API) | `Root.tsx`, `apps/api/src/routes` |
| 5 | Split context, reels, WebMCP | `src/context`, `ReelsSection.jsx`, `src/agent` | `state/session.tsx`, `features/reels`, `agent`, change stream |
| 6 | Strict TypeScript, signed media, MCP v2, CI | — | This repository |

## Integrity penalty check (slide 44)

| Rule | Check | Result |
|------|-------|--------|
| Exposed credentials | `git grep -nE "AIza\|-----BEGIN\|mongodb(\+srv)?://[^<]\|herokuapp\|gridfs-stream"` | Matches are the rules in `AGENTS.md`, notes in `docs/` and the audit, the scanner's own patterns, and test values built at run time. No credential |
| Credentials in history | `git log --all -p -G` for Google keys, private keys, OAuth secrets and `sk-` keys | No match |
| Dead Heroku URLs, `gridfs-stream` | Same `git grep` | Mentioned as forbidden only |
| Mutating agent tools | `propose_a11y_patch` is the only one | Needs `user-approval` in the agent, is absent from the HTTP endpoint, and never edits source |

## Still open

- Real handcam video with signed upload.
- The avatar endpoint still buffers its file in the API.
- The change stream ran against an in-memory replica set, not against Atlas.
- Hosted PostgreSQL, the Gemini summary and the enforcing CSP need the repository owner (`VERIFICATION.md`).
