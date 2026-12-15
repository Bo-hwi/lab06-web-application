import { request } from 'node:http';
import type { Server } from 'node:http';
import { Client } from '@modelcontextprotocol/client';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { LATEST_PROTOCOL_VERSION } from '@modelcontextprotocol/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHttpServer, listenLocal } from '../src/http.js';
import { makeRepo } from './helpers.js';

const INITIALIZE = {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: { protocolVersion: LATEST_PROTOCOL_VERSION, capabilities: {}, clientInfo: { name: 'http-test', version: '1.0.0' } },
};

describe('Streamable HTTP transport', () => {
  let server: Server;
  let baseUrl: string;
  let boundAddress: string;

  beforeAll(async () => {
    server = createHttpServer({ repoRoot: makeRepo({ 'a.ts': 'export const a = 1;\n' }) });
    const address = await listenLocal(server, 0);
    boundAddress = address.address;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  const post = (headers: Record<string, string>) =>
    fetch(`${baseUrl}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...headers },
      body: JSON.stringify(INITIALIZE),
    });

  it('binds to 127.0.0.1 only, never 0.0.0.0', () => {
    expect(boundAddress).toBe('127.0.0.1');
  });

  it('rejects a foreign Origin with 403', async () => {
    const res = await post({ Origin: 'https://evil.example' });
    expect(res.status).toBe(403);
  });

  it('rejects an Origin that only looks like localhost', async () => {
    const res = await post({ Origin: 'http://localhost.evil.example' });
    expect(res.status).toBe(403);
  });

  it('accepts the Vite dev origin http://localhost:5173', async () => {
    const res = await post({ Origin: 'http://localhost:5173' });
    expect(res.status).toBe(200);
  });

  it('accepts a non-browser client without an Origin header', async () => {
    const res = await post({});
    expect(res.status).toBe(200);
  });

  it('rejects a Host header that is not localhost (DNS rebinding) with 403', async () => {
    // fetch() cannot override Host, so use node:http directly.
    const status = await new Promise<number>((resolve, reject) => {
      const req = request(
        `${baseUrl}/mcp`,
        {
          method: 'POST',
          headers: { Host: 'attacker.example', 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
        },
        (res) => {
          res.resume();
          resolve(res.statusCode ?? 0);
        },
      );
      req.on('error', reject);
      req.end(JSON.stringify(INITIALIZE));
    });
    expect(status).toBe(403);
  });

  it('answers 404 outside /mcp', async () => {
    const res = await fetch(`${baseUrl}/other`);
    expect(res.status).toBe(404);
  });

  it('serves real MCP calls over HTTP, including isError frames', async () => {
    const client = new Client({ name: 'http-client', version: '1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`)));
    try {
      const { tools } = await client.listTools();
      expect(tools.map((tool) => tool.name)).toContain('read_source_file');

      const ok = await client.callTool({ name: 'read_source_file', arguments: { path: 'a.ts' } });
      expect(ok.structuredContent).toMatchObject({ path: 'a.ts' });

      const missing = await client.callTool({ name: 'read_source_file', arguments: { path: 'missing.ts' } });
      expect(missing.isError).toBe(true);
    } finally {
      await client.close();
    }
  });
});
