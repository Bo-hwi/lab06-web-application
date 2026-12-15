import { pathToFileURL } from 'node:url';
import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { auditResult, ok, toolError } from './results.js';
import { AuditWcagButtonsInput, AuditWcagButtonsOutput, auditWcagButtons } from './tools/auditWcagButtons.js';
import { CheckEnvLeaksInput, CheckEnvLeaksOutput, checkEnvLeaks } from './tools/checkEnvLeaks.js';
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

  server.registerTool(
    'check_env_leaks',
    {
      title: 'Check for leaked secrets',
      description:
        'Read-only. Scans source files for hardcoded secrets (Google/Firebase keys, private keys, DB credentials, secret assignments) and finds .env files that git does not ignore. Values are masked. Returns isError: true when anything is found.',
      inputSchema: CheckEnvLeaksInput,
      outputSchema: CheckEnvLeaksOutput,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ rootDir }) => {
      try {
        return auditResult(checkEnvLeaks(repoRoot, rootDir), 'check_env_leaks');
      } catch (err) {
        return toolError(err);
      }
    },
  );

  server.registerTool(
    'audit_wcag_buttons',
    {
      title: 'Audit interactive elements (WCAG 2.2)',
      description:
        'Read-only static scan of .tsx files: clickable <div> elements without role, tabIndex and a key handler, and <button> elements without an accessible name. Returns isError: true when anything is found.',
      inputSchema: AuditWcagButtonsInput,
      outputSchema: AuditWcagButtonsOutput,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ rootDir }) => {
      try {
        return auditResult(auditWcagButtons(repoRoot, rootDir), 'audit_wcag_buttons');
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
