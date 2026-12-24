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
| `bonus/advanced` | Bonus work, not deployed (based on `homework/3`) |
| `feature/capstone` | Dossiers, petition, reels, matchday reactions, WebMCP; not deployed (based on `bonus/advanced`) |

### Bonus work

`bonus/advanced` adds an offline post queue ([A1](docs/bonus/A1.md)), PostgreSQL roles with an append-only audit log ([A2](docs/bonus/A2.md)), an MCP HTTP endpoint with a pull request reviewer ([A3](docs/bonus/A3.md)) and security and accessibility hardening ([A4](docs/bonus/A4.md)). See the [verification table](docs/bonus/VERIFICATION.md) and the [capstone matrix](docs/bonus/CAPSTONE_MATRIX.md).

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