# Exercise 3.2 - Verified 2026 Web Developer Skills Report

Branch: `exercise/3`. Source slides: Lab 6 Part 1, slides 15 (Exercise 3.1) and 16 (Exercise 3.2).

Method: every number on the slides was looked up in its primary source where one could be reached, otherwise in a
named secondary source. A claim is **VERIFIED** only when the number, the population and the year all match.
When the number exists but the slide attaches it to a different question, population or year, it is **CORRECTED**.
When no source was found, it is **UNVERIFIED (slide claim)** and must not be repeated as fact.

Accessed dates are the dates the page was read during this session (2026-12-14 / 2026-12-15, UTC+7).

## 1. Slide claims vs sources

| # | Claim on slide | Verified value | Source (URL, accessed) | Status |
|---|---|---|---|---|
| 1 | AGENTS.md "adopted by over 60,000 production repositories" (slide 15) | "used by over 60k open-source projects". Open-source projects, not production repositories | https://agents.md/ (2026-12-14) | CORRECTED |
| 2 | AGENTS.md recognised by GitHub Copilot, Codex, Gemini CLI, Cursor, Windsurf (slide 15) | All five are listed on the site, among others | https://agents.md/ (2026-12-14) | VERIFIED |
| 3 | AGENTS.md stewarded by the Linux Foundation AAIF; nearest file takes precedence (slide 15) | "stewarded by the Agentic AI Foundation under the Linux Foundation"; agents read the nearest file in the tree, so the closest one takes precedence; explicit user prompts override everything | https://agents.md/ (2026-12-14) | VERIFIED |
| 4 | "DORA 2026 Insights": AI raises output but causes an "Instability Tax" with drastically elevated change failure rates (slide 15) | The latest DORA report found is **2025** (*State of AI-assisted Software Development*, survey June-July 2025, ~5,000 respondents). It associates higher AI adoption with higher throughput **and** higher delivery instability. "Instability Tax" is not DORA's term; "drastically" is not quantified in the report | https://services.google.com/fh/files/misc/2025_state_of_ai_assisted_software_development.pdf ; https://cloud.google.com/blog/products/ai-machine-learning/announcing-the-2025-dora-report (2026-12-15) | CORRECTED (year and wording) |
| 5 | "69.3% encounter plausible but incorrect AI code" (Stack Overflow 2026) | In the 2026 survey, **69.3%** is the share using AI for "Generating code in a familiar area" (8,402 respondents). The 2026 AI page has no "almost right" frustration figure. The closest real figure is from the **2025** survey: 66% chose "AI solutions that are almost right, but not quite" | https://survey.stackoverflow.co/2026/ai (2026-12-14); 2025 figure via https://www.infoworld.com/article/4031673/ (2026-12-15) | CORRECTED (number attached to the wrong question) |
| 6 | "-19% drop in entry-level hiring (ages 22-25)", Stanford, August 2026 | Brynjolfsson, Chandar & Chen, *Canaries in the Coal Mine?*, revised 12 Aug 2026: employment of workers aged 22-25 in AI-exposed occupations is **19% below** where it would be had it kept pace with less-exposed peers. It is a relative **employment** gap across AI-exposed occupations, not a drop in hiring, and not specific to software roles | https://digitaleconomy.stanford.edu/publication/canaries-in-the-coal-mine-six-facts-about-the-recent-employment-effects-of-artificial-intelligence/ (2026-12-15) | CORRECTED (metric: employment gap, not hiring) |
| 7 | TypeScript is the #1 language on GitHub Octoverse | TypeScript overtook Python and JavaScript in August 2025 (Octoverse 2025, by monthly contributors). The 2026 report keeps it first | https://github.blog/news-insights/octoverse/octoverse-a-new-developer-joins-github-every-second-as-ai-leads-typescript-to-1/ (2026-12-15); 2026 via https://www.techrepublic.com/article/news-github-octoverse-2026-typescript-rust/ (2026-12-15) | VERIFIED (measure: monthly contributors) |
| 8 | Zod "used in 78% of modern React apps" | 78% of **State of React 2025 survey respondents** in the schema-validation question (about 3,760 respondents). Survey respondents are not "React apps" | Secondary: https://certificates.dev/blog/breaking-down-state-of-react-2025-results (2026-12-15). The primary page https://2025.stateofreact.com/en-US/libraries/ did not show the figure without expanding the list | CORRECTED (population); primary NOT CONFIRMED |
| 9 | Vite "92% satisfaction" | State of JavaScript 2025: Vite has the highest satisfaction, **98%** | https://2025.stateofjs.com/en-US/awards/ (2026-12-15) | CORRECTED (understated) |
| 10 | PostgreSQL "57.9% industry adoption" | Stack Overflow 2026: **57.9%** of respondents used PostgreSQL in the past year (6,984 people). Survey usage, not industry-wide adoption | https://survey.stackoverflow.co/2026/technology (2026-12-14) | VERIFIED (number); wording narrowed |
| 11 | "48% of tech leads only trust AI-authored PRs backed by verifiable automated tests" | No source found. Nearby real 48% figures measure other things: Stack Overflow 2026 says 48% of all respondents trust AI when they can easily validate the answer; Sonar says 48% of developers always check AI code before committing. Neither is about tech leads or PRs | https://survey.stackoverflow.co/2026/ai (2026-12-14); https://www.sonarsource.com/blog/ai-coding-trust-gap/ (2026-12-15) | UNVERIFIED (slide claim) |
| 12 | WCAG 2.2 AA "enforced under the European Accessibility Act" | EAA applies from 28 June 2025. Its presumption of conformity is EN 301 549; the cited version v3.2.1 references **WCAG 2.1 AA**. EN 301 549 v4.1.1 (published Sept 2026) moves to WCAG 2.2 AA, but only counts once cited in the Official Journal. Targeting 2.2 AA is sensible; calling it "enforced" is not accurate yet | https://nda.ie/news/en301549-published ; https://siteimprove.com/en/blog/the-european-accessibility-act-frequently-asked-questions/ (2026-12-15) | CORRECTED |

Result: 4 VERIFIED, 7 CORRECTED, 1 UNVERIFIED out of 12 checked claims. The recurring failure is not invented numbers.
Real numbers are moved to a different question, population or year (rows 1, 5, 6, 8, 10, 11). This is the exact
"plausible but incorrect" pattern the slide warns about, so this table is itself the Exercise 3.2 evidence of
verification discipline.

## 2. The six differentiators mapped to evidence in this repo

| Skill (slide 16) | Evidence in this repository | Gap I can name |
|---|---|---|
| 1. Strict typing and runtime schemas | `tsconfig.base.json` (`strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`); Zod 4 contracts `apps/web/src/types/post.ts`, `apps/api/src/routes/media.ts` (`SignRequestSchema`: rejects 0, negative, fractional sizes); realtime payloads parsed in `usePusherDelta.ts`; MCP tools declare `inputSchema` + `outputSchema` (`packages/mcp-audit-server/src/server.ts`) | No shared schema package: web and api each own a copy of the post contract |
| 2. Modern component architecture | React 19 `createRoot` + `StrictMode` (`apps/web/src/main.tsx`); Vite 8; native `<dialog>` sign-in (`e09ec3f`); reducer-based feed state (`c05a17d`) | No Next.js 16 / server components in this lab; I have not built a server-client boundary |
| 3. Backend and security | Express 5 single `errorHandler`; Firebase Bearer guard returns 401 before 400 (`2ef8377`); ownership check on `mediaUrl`; multer 2.5 limits + magic bytes (`943996a`); signed direct upload, no GridFS (`ADR-001`, `68d5f05`) | MongoDB, not PostgreSQL; no OAuth 2.1 flow of my own (Firebase issues the tokens) |
| 4. CI/CD and observability | GitHub Actions `ci.yml` (`6a1fb23`): `npm ci`, typecheck, lint, 150 unit/integration tests, MCP self-audit, Playwright E2E; green run https://github.com/Bo-hwi/lab06-web-application/actions/runs/49467596789 | No Sentry / OpenTelemetry; no production error tracing |
| 5. AI verification discipline | `AI_FAILURE_AUDIT.md` sections per exercise; red-then-green repro for every legacy pattern (stdio `console.log`, `0.0.0.0` bind, unapproved patch, missing `aria-pressed`); section 1 of this file | Several of my own (B) entries are lockfile and process mistakes, so verification is still manual habit, not reflex |
| 6. MCP tooling and accessibility | `@modelcontextprotocol/server` 2.5 stdio + Streamable HTTP on 127.0.0.1 with Origin 403 (`a9d4226`, `13ca0a7`); `check_env_leaks` and `audit_wcag_buttons` returning `isError` + `structuredContent` (`f780d15`); bounded `ToolLoopAgent` with approval gate (`613ac89`); real `<button aria-pressed>` checked by E2E | No automated axe or Lighthouse accessibility audit in CI; WCAG 2.2-only criteria (target size, focus not obscured) not tested |

Test counts at `6a1fb23` (from pasted local output and the CI run): api 50, web 61, mcp-audit-server 39, e2e 2.

## 3. Three weaknesses I still have

1. **Observability.** I can prove code works before merge, but I cannot see it fail in production. Next step:
   add OpenTelemetry traces to the Express API and an error boundary that reports to Sentry.
2. **Relational data and real database operations.** All persistence here is MongoDB, tested on an in-memory
   server; my Atlas connection failed on TLS and I worked around it. Next step: rebuild the posts API on
   PostgreSQL with migrations and run it against a real database in CI.
3. **Release discipline under time pressure.** In this lab I committed once without running `npm install`
   (lockfile out of sync, B-E1-2) and accepted slide numbers until I checked them. Next step: the CI gate now catches
   the first; for the second, I keep the rule from section 1: no number goes into a document without a source row.

> Review note for the student: sections 2-3 are drafted from repository evidence and this session's audit.
> Edit them so every sentence is something you can say yourself in the defense.
