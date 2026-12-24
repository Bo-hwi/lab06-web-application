import { request } from 'node:http';
import type { Server } from 'node:http';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHttpServer, listenLocal } from '../src/http.js';
import { FAKE, makeRepo } from './helpers.js';

const VERSION = '2026-07-28';
const LIST_TOOLS = {
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/list',
  params: {
    _meta: {
      'io.modelcontextprotocol/protocolVersion': VERSION,
      'io.modelcontextprotocol/clientInfo': { name: 'http-test', version: '1.0.0' },
      'io.modelcontextprotocol/clientCapabilities': {},
    },
  },
};
const HEADERS = {
  'Content-Type': 'application/json',
  Accept: 'application/json, text/event-stream',
  'MCP-Protocol-Version': VERSION,
  'Mcp-Method': 'tools/list',
};

describe('POST /mcp (stateless, read-only)', () => {
  let server: Server;
  let url: string;
  let address: string;

  beforeAll(async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    server = createHttpServer({
      repoRoot: makeRepo({ 'src/config.ts': `export const k = '${FAKE.firebaseKey}';\n` }),
      allowedOrigins: ['localhost', 'reviewer.example'],
    });
    const bound = await listenLocal(server, 0);
    address = bound.address;
    url = `http://127.0.0.1:${bound.port}/mcp`;
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  const post = (headers: Record<string, string>, body: string = JSON.stringify(LIST_TOOLS)) =>
    fetch(url, { method: 'POST', headers, body });

  it('listens on loopback only', () => {
    expect(address).toBe('127.0.0.1');
  });

  it.each([
    ['no Origin (not a browser)', {}],
    ['an allowed Origin', { Origin: 'https://reviewer.example' }],
  ])('accepts %s', async (_name, extra) => {
    const res = await post({ ...HEADERS, ...extra });
    expect(res.status).toBe(200);
    expect(res.headers.get('mcp-session-id')).toBeNull();
  });

  it.each(['https://evil.example', 'http://localhost.evil.example', 'null'])('rejects Origin %s with 403', async (Origin) => {
    expect((await post({ ...HEADERS, Origin })).status).toBe(403);
  });

  it('rejects a foreign Host header with 403 (DNS rebinding)', async () => {
    // fetch() cannot override Host.
    const status = await new Promise((resolve, reject) => {
      const req = request(url, { method: 'POST', headers: { ...HEADERS, Host: 'evil.example' } }, (res) => {
        res.resume();
        resolve(res.statusCode);
      });
      req.on('error', reject);
      req.end(JSON.stringify(LIST_TOOLS));
    });
    expect(status).toBe(403);
  });

  it.each([
    ['a missing MCP-Protocol-Version', { 'MCP-Protocol-Version': undefined }],
    ['an MCP-Protocol-Version that differs from the body', { 'MCP-Protocol-Version': '2025-06-18' }],
    ['a missing Mcp-Method', { 'Mcp-Method': undefined }],
    ['an Mcp-Method that differs from the body', { 'Mcp-Method': 'tools/call' }],
  ])('rejects %s with 400', async (_name, change) => {
    const headers = Object.fromEntries(
      Object.entries({ ...HEADERS, ...change }).filter((entry): entry is [string, string] => entry[1] !== undefined),
    );
    expect((await post(headers)).status).toBe(400);
  });

  it('answers 405 to GET, 404 to another path and 413 to a huge body', async () => {
    expect((await fetch(url)).status).toBe(405);
    expect((await fetch(url.replace('/mcp', '/other'))).status).toBe(404);
    expect((await post(HEADERS, 'x'.repeat(1024 * 1024 + 1))).status).toBe(413);
  });

  it('serves an SDK client, without the mutating tool', async () => {
    const client = new Client({ name: 'http-test', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
    await client.connect(new StreamableHTTPClientTransport(new URL(url)));
    try {
      const { tools } = await client.listTools();
      expect(tools.map((tool) => tool.name).sort()).toEqual(['audit_wcag_buttons', 'audit_wcag_route', 'measure_web_vitals', 'scan_env_secrets']);
      const result = await client.callTool({ name: 'scan_env_secrets', arguments: { rootDir: '.' } });
      expect(result.structuredContent).toMatchObject({ findingCount: 1 });
    } finally {
      await client.close();
    }
  });
});
