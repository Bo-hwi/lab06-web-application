import { pathToFileURL } from 'node:url';
import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { ok, toolError } from './results.js';
import { ReadSourceFileInput, ReadSourceFileOutput, readSourceFile } from './tools/readSourceFile.js';

/** MCP v2 server (`@modelcontextprotocol/server` + Zod 4). Every tool is registered with input and output schemas. */
export function createAuditServer(repoRoot: string): McpServer {
  const server = new McpServer({ name: 'mcp-audit-server', version: '1.0.0' });

  server.registerTool(
    'read_source_file',
    {
      title: 'Read a source file',
      description: 'Read-only. Returns the text of one file inside the repository so an agent can inspect component code. Refuses .env files.',
      inputSchema: ReadSourceFileInput,
      outputSchema: ReadSourceFileOutput,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ path }) => {
      try {
        return ok(readSourceFile(repoRoot, path));
      } catch (err) {
        return toolError(err);
      }
    },
  );

  return server;
}

async function main() {
  // stdio rule: stdout carries JSON-RPC frames only. Every diagnostic goes to stderr via console.error.
  const repoRoot = process.env['MCP_AUDIT_ROOT'] ?? process.cwd();
  const server = createAuditServer(repoRoot);
  await server.connect(new StdioServerTransport());
  console.error(`[mcp-audit-server] ready on stdio, root=${repoRoot}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err: unknown) => {
    console.error('[mcp-audit-server] fatal', err);
    process.exit(1);
  });
}
