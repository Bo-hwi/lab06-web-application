# Lab 6 Web Application

UIT S3T Lab 6: media social evidence feed, custom MCP QA agent, and CI/observability capstone.

## Structure

```
apps/web               React 19 + Vite 8 + TypeScript strict
apps/api               Express 5 + Mongoose 8 + TypeScript
packages/              MCP audit server (homework 2)
tests/e2e              Playwright suite (homework 3)
```

## Branches

| Branch | Content |
|--------|---------|
| `main` | Scaffold only |
| `homework/1` | Media social platform |
| `homework/2` | MCP server and QA agent (based on `homework/1`) |
| `homework/3` | Tracker, CI/CD, observability (based on `homework/2`) |

## Quick start

```powershell
npm install
npm run typecheck
npm run lint
npm run dev -w apps/api
npm run dev -w apps/web
```

Health check: `GET http://localhost:3000/api/health` returns `{ "status": "ok" }`.

## Governance

- `AGENTS.md`: rules for AI coding agents in this repo
- `AI_FAILURE_AUDIT.md`: log of AI and slide-code defects with verified fixes

Deployment links and the architecture diagram are added in homework 3.