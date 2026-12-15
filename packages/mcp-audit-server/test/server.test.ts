import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { afterEach, describe, expect, it } from 'vitest';
import { createAuditServer } from '../src/server.js';
import { FAKE, LEGACY_COMPONENT, ACCESSIBLE_COMPONENT, makeRepo } from './helpers.js';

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

const COMPONENT = 'export function Hello() {\n  return <p>Hello</p>;\n}\n';

describe('MCP audit server (v2 SDK)', () => {
  it('registers three read-only tools, each with input and output schemas', async () => {
    const client = await connect(makeRepo({}));
    const { tools } = await client.listTools();

    expect(tools.map((tool) => tool.name).sort()).toEqual(['audit_wcag_buttons', 'check_env_leaks', 'read_source_file']);
    for (const tool of tools) {
      expect(tool.inputSchema.type).toBe('object');
      expect(tool.outputSchema?.type).toBe('object');
      expect(tool.annotations?.readOnlyHint).toBe(true);
    }
  });

  it('Sprint 3: a planted secret returns isError: true with masked structuredContent', async () => {
    const client = await connect(makeRepo({ 'src/config.ts': `export const k = '${FAKE.googleKey}';\n` }));

    const result = await client.callTool({ name: 'check_env_leaks', arguments: { rootDir: '.' } });

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({
      findingCount: 1,
      findings: [{ file: 'src/config.ts', line: 1, rule: 'google-api-key', preview: 'AIza...' }],
    });
    expect(JSON.stringify(result)).not.toContain(FAKE.googleKey);
  });

  it('Sprint 3: an unlabelled button returns isError: true with structuredContent', async () => {
    const client = await connect(makeRepo({ 'apps/web/src/Options.tsx': LEGACY_COMPONENT }));

    const result = await client.callTool({ name: 'audit_wcag_buttons', arguments: { rootDir: 'apps/web/src' } });

    expect(result.isError).toBe(true);
    expect(result.structuredContent).toMatchObject({ findingCount: 2 });
  });

  it('Sprint 3: clean code returns structuredContent without isError', async () => {
    const client = await connect(makeRepo({ 'apps/web/src/Options.tsx': ACCESSIBLE_COMPONENT }));

    const wcag = await client.callTool({ name: 'audit_wcag_buttons', arguments: { rootDir: 'apps/web/src' } });
    const leaks = await client.callTool({ name: 'check_env_leaks', arguments: { rootDir: '.' } });

    expect(wcag.isError).toBeFalsy();
    expect(wcag.structuredContent).toMatchObject({ findingCount: 0, findings: [] });
    expect(leaks.isError).toBeFalsy();
  });

  it('applies the default rootDir from the Zod schema', async () => {
    const client = await connect(makeRepo({ 'apps/web/src/Options.tsx': LEGACY_COMPONENT }));
    const result = await client.callTool({ name: 'audit_wcag_buttons', arguments: {} });
    expect(result.structuredContent).toMatchObject({ scannedFiles: 1 });
  });

  it('returns structuredContent for a file inside the repository', async () => {
    const client = await connect(makeRepo({ 'apps/web/src/Hello.tsx': COMPONENT }));

    const result = await client.callTool({ name: 'read_source_file', arguments: { path: 'apps/web/src/Hello.tsx' } });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toEqual({ path: 'apps/web/src/Hello.tsx', bytes: COMPONENT.length, content: COMPONENT });
  });

  it.each([
    ['a missing file', 'apps/web/src/Missing.tsx', 'File not found'],
    ['a path outside the repository', '../../../etc/passwd', 'outside the allowed directory'],
    ['a directory', 'apps', 'Not a file'],
    ['an env file', 'apps/api/.env', 'environment file'],
  ])('returns an isError frame (not a crash) for %s', async (_label, path, message) => {
    const client = await connect(makeRepo({ 'apps/web/src/Hello.tsx': COMPONENT, 'apps/api/.env': 'X=1\n' }));

    const result = await client.callTool({ name: 'read_source_file', arguments: { path } });

    expect(result.isError).toBe(true);
    expect(result.content).toEqual([{ type: 'text', text: expect.stringContaining(message) }]);
    expect(result.structuredContent).toBeUndefined();
  });

  it('keeps serving after an error frame', async () => {
    const client = await connect(makeRepo({ 'a.ts': 'export {};\n' }));

    await client.callTool({ name: 'read_source_file', arguments: { path: 'missing.ts' } });
    const second = await client.callTool({ name: 'read_source_file', arguments: { path: 'a.ts' } });

    expect(second.isError).toBeFalsy();
  });

  it('rejects input that fails the Zod schema', async () => {
    const client = await connect(makeRepo({}));

    const result = await client.callTool({ name: 'read_source_file', arguments: { path: '' } });

    expect(result.isError).toBe(true);
  });
});
