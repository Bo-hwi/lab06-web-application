# AGENTS.md - packages/mcp-audit-server (MCP server and QA agent)

Applies to files under `packages/mcp-audit-server/`. Root `AGENTS.md` still applies; rules here are stricter.

## Commands

```powershell
npm run test -w packages/mcp-audit-server
npm run dev -w packages/mcp-audit-server        # stdio server
npm run dev:http -w packages/mcp-audit-server   # Streamable HTTP on http://127.0.0.1:3333/mcp
npm run audit:self -w packages/mcp-audit-server # both audits against this repo, exit 1 on findings
npm run agent -w packages/mcp-audit-server      # Gemini QA agent (needs GOOGLE_GENERATIVE_AI_API_KEY)
```

## Rules

- SDK: `@modelcontextprotocol/server` 2.x with Zod 4. Never import `@modelcontextprotocol/sdk` (v1).
- Register tools with `server.registerTool(name, { description, inputSchema, outputSchema, annotations }, handler)`.
  Successful results return `structuredContent` matching `outputSchema`.
- stdio: stdout is the JSON-RPC channel. No `console.log` anywhere in `src/`; use `console.error`.
- Expected failures return `{ isError: true, content: [{ type: 'text', text }] }` via `toolError()`; never crash the
  process. Audit tools set `isError: true` when `findingCount > 0` and still return `structuredContent`.
- File access goes through `resolveInside()`; tools refuse paths outside the repository and never read `.env` files.
- Reports mask secrets (first 4 characters only). A deliberate fake secret in a test needs the
  `check-env-leaks: allow` marker on that line.
- Streamable HTTP binds `127.0.0.1` only and keeps the Host and Origin guards from `@modelcontextprotocol/node`.

## Agent safety

- `ToolLoopAgent` always has `stopWhen: isStepCount(20)` and `toolApproval: { applyPatch: 'user-approval' }`.
- `applyPatch` is the only mutating tool. It writes to `.agent-patches/` (gitignored) and never edits source.
  Renaming it requires updating `MUTATING_TOOL`; `createQaAgent` throws if the tool is missing.
- Tests use `MockLanguageModelV4` from `ai/test`; no test calls a real model or the network.
