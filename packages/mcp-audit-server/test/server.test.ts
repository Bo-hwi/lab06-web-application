import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { afterEach, describe, expect, it } from 'vitest';
import { createAuditServer } from '../src/server.js';
import { CLICKABLE_DIV_COMPONENT, FAKE, makeRepo } from './helpers.js';

const clients: Client[] = [];

async function connect(repoRoot: string): Promise<Client> {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await createAuditServer(repoRoot).connect(serverSide);
  const client = new Client({ name: 'test-client', version: '1.0.0' });
  await client.connect(clientSide);
  clients.push(client);
  return client;
}

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()));
});

describe('MCP audit server', () => {
  it('lists 4 tools with schemas and correct read-only annotations', async () => {
    const client = await connect(makeRepo({}));
    const { tools } = await client.listTools();
    const byName = new Map(tools.map((tool) => [tool.name, tool]));

    expect([...byName.keys()].sort()).toEqual(['audit_wcag_buttons', 'audit_wcag_route', 'measure_web_vitals', 'propose_a11y_patch', 'scan_env_secrets']);
    expect(byName.get('scan_env_secrets')?.annotations?.readOnlyHint).toBe(true);
    expect(byName.get('audit_wcag_route')?.annotations?.readOnlyHint).toBe(true);
    expect(byName.get('propose_a11y_patch')?.annotations?.readOnlyHint).toBe(false);
    expect(byName.get('propose_a11y_patch')?.annotations?.destructiveHint).toBe(false);
    for (const tool of tools) {
      expect(tool.inputSchema.type).toBe('object');
      expect(tool.outputSchema?.type).toBe('object');
    }
  });

  it('returns structuredContent for a planted secret', async () => {
    const client = await connect(makeRepo({ 'src/config.ts': `export const k = '${FAKE.firebaseKey}';\n` }));

    const result = await client.callTool({ name: 'scan_env_secrets', arguments: { rootDir: '.' } });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({ findingCount: 1, findings: [{ rule: 'firebase-api-key', preview: 'AIza…' }] });
  });

  it('returns isError (not a crash) for a path outside the repository', async () => {
    const client = await connect(makeRepo({}));

    const result = await client.callTool({ name: 'scan_env_secrets', arguments: { rootDir: '../../..' } });

    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.content)).toContain('outside the allowed directory');
  });

  it('refuses non-local URLs in audit_wcag_route without launching a browser', async () => {
    const client = await connect(makeRepo({}));

    const result = await client.callTool({ name: 'audit_wcag_route', arguments: { url: 'http://169.254.169.254/latest/meta-data' } });

    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.content)).toContain('Only localhost URLs are allowed');
  });

  it('finds the clickable div and proposes a patch through the protocol', async () => {
    const client = await connect(makeRepo({ 'apps/web/src/Options.tsx': CLICKABLE_DIV_COMPONENT }));

    const audit = await client.callTool({ name: 'audit_wcag_buttons', arguments: { rootDir: 'apps/web/src' } });
    expect(audit.structuredContent).toMatchObject({ violationCount: 1 });

    const patch = await client.callTool({ name: 'propose_a11y_patch', arguments: { filePath: 'apps/web/src/Options.tsx', issue: 'clickable-div' } });
    expect(patch.structuredContent).toMatchObject({ replacedElements: 1 });
  });
});
