import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadAgentTools } from '../src/agent/auditTools.js';
import { createHttpServer, listenLocal } from '../src/http.js';
import { LEGACY_COMPONENT, makeRepo } from './helpers.js';

describe('agent tools over Streamable HTTP (@ai-sdk/mcp)', () => {
  let server: Server;
  let mcpUrl: string;
  let repoRoot: string;

  beforeAll(async () => {
    repoRoot = makeRepo({ 'apps/web/src/Options.tsx': LEGACY_COMPONENT });
    server = createHttpServer({ repoRoot });
    const address = await listenLocal(server, 0);
    mcpUrl = `http://127.0.0.1:${address.port}/mcp`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('exposes the 3 MCP tools plus applyPatch to the agent', async () => {
    const { tools, close } = await loadAgentTools({ mcpUrl, repoRoot });
    try {
      expect(Object.keys(tools).sort()).toEqual(['applyPatch', 'audit_wcag_buttons', 'check_env_leaks', 'read_source_file']);
    } finally {
      await close();
    }
  });
});
