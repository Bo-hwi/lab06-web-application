import { pathToFileURL } from 'node:url';
import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { ToolInputError } from './paths.js';
import { AuditWcagButtonsInput, AuditWcagButtonsOutput, auditWcagButtons } from './tools/auditWcagButtons.js';
import { AuditWcagRouteInput, AuditWcagRouteOutput, auditWcagRoute } from './tools/auditWcagRoute.js';
import { MeasureWebVitalsInput, MeasureWebVitalsOutput, measureWebVitals } from './tools/measureWebVitals.js';
import { ProposeA11yPatchInput, ProposeA11yPatchOutput, proposeA11yPatch } from './tools/proposeA11yPatch.js';
import { ScanEnvSecretsInput, ScanEnvSecretsOutput, scanEnvSecrets } from './tools/scanEnvSecrets.js';

/** Expected failures become `isError: true` results so the calling model can self-correct; anything else is rethrown. */
function toolError(err: unknown) {
  if (err instanceof ToolInputError || err instanceof TypeError) {
    return { isError: true, content: [{ type: 'text' as const, text: err.message }] };
  }
  throw err;
}

function ok<T extends Record<string, unknown>>(result: T) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(result) }], structuredContent: result };
}

export interface AuditServerOptions {
  /** Leaves out every mutating tool. Used by the HTTP endpoint, whose caller is not a person at a terminal. */
  readOnly?: boolean;
}

export function createAuditServer(repoRoot: string, { readOnly = false }: AuditServerOptions = {}): McpServer {
  const server = new McpServer({ name: 'mcp-audit-server', version: '1.0.0' });

  server.registerTool(
    'scan_env_secrets',
    {
      title: 'Scan for leaked secrets',
      description: 'Read-only scan for hardcoded API keys, private keys, DB credentials, Heroku URLs and un-ignored .env files. Values are masked.',
      inputSchema: ScanEnvSecretsInput,
      outputSchema: ScanEnvSecretsOutput,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ rootDir }) => {
      try {
        return ok(scanEnvSecrets(repoRoot, rootDir));
      } catch (err) {
        return toolError(err);
      }
    },
  );

  server.registerTool(
    'audit_wcag_buttons',
    {
      title: 'Find clickable divs',
      description: 'Read-only static scan of .tsx files for clickable <div> elements without role and tabIndex.',
      inputSchema: AuditWcagButtonsInput,
      outputSchema: AuditWcagButtonsOutput,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ rootDir }) => {
      try {
        return ok(auditWcagButtons(repoRoot, rootDir));
      } catch (err) {
        return toolError(err);
      }
    },
  );

  server.registerTool(
    'audit_wcag_route',
    {
      title: 'Audit a local route for WCAG 2.2 AA',
      description: 'Opens a localhost URL in headless Chromium, returns axe-core WCAG violations and the ARIA snapshot.',
      inputSchema: AuditWcagRouteInput,
      outputSchema: AuditWcagRouteOutput,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ url }) => {
      try {
        return ok(await auditWcagRoute(url));
      } catch (err) {
        return toolError(err);
      }
    },
  );

  server.registerTool(
    'measure_web_vitals',
    {
      title: 'Measure LCP and interaction latency',
      description: 'Opens a localhost URL in headless Chromium and returns lab values for LCP and key-press latency.',
      inputSchema: MeasureWebVitalsInput,
      outputSchema: MeasureWebVitalsOutput,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ url }) => {
      try {
        return ok(await measureWebVitals(url));
      } catch (err) {
        return toolError(err);
      }
    },
  );

  if (readOnly) return server;

  server.registerTool(
    'propose_a11y_patch',
    {
      title: 'Propose an accessibility patch',
      description: 'MUTATING: writes a unified diff to .agent-patches/ that turns clickable <div> elements into <button>. Never edits source. Requires human approval.',
      inputSchema: ProposeA11yPatchInput,
      outputSchema: ProposeA11yPatchOutput,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async ({ filePath }) => {
      try {
        return ok(proposeA11yPatch(repoRoot, filePath));
      } catch (err) {
        return toolError(err);
      }
    },
  );

  return server;
}

async function main() {
  // stdout carries JSON-RPC frames only; every diagnostic goes to stderr.
  const repoRoot = process.env['MCP_AUDIT_ROOT'] ?? process.cwd();
  const server = createAuditServer(repoRoot);
  await server.connect(new StdioServerTransport());
  console.error(`[mcp-audit-server] ready, root=${repoRoot}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err: unknown) => {
    console.error('[mcp-audit-server] fatal', err);
    process.exit(1);
  });
}
