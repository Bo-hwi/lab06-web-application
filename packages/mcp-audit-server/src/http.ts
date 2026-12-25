import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { pathToFileURL } from 'node:url';
import {
  createMcpHandler,
  hostHeaderValidationResponse,
  localhostAllowedHostnames,
  localhostAllowedOrigins,
  originValidationResponse,
} from '@modelcontextprotocol/server';
import { createAuditServer } from './server.js';

const MAX_BODY_BYTES = 1024 * 1024;

export interface HttpServerOptions {
  repoRoot: string;
  /** Hostnames (no scheme, no port) a browser Origin may have. Default: localhost only. */
  allowedOrigins?: string[];
  /** Hostnames the Host header may have. Default: localhost only. */
  allowedHosts?: string[];
}

class BodyTooLargeError extends Error {}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new BodyTooLargeError();
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function headersOf(req: IncomingMessage): Headers {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    for (const item of Array.isArray(value) ? value : [value ?? '']) headers.append(name, item);
  }
  return headers;
}

function sendJson(res: ServerResponse, status: number, error: string, headers: Record<string, string> = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json', ...headers }).end(JSON.stringify({ error }));
}

/**
 * Stateless Streamable HTTP endpoint: POST /mcp, protocol 2026-07-28 only, read-only tools only.
 * Origin and Host are checked before the body is read (403). The SDK then checks MCP-Protocol-Version and Mcp-Method
 * against the body, and builds a fresh server for every request.
 */
export function createHttpServer(options: HttpServerOptions): Server {
  const allowedOrigins = options.allowedOrigins ?? localhostAllowedOrigins();
  const allowedHosts = options.allowedHosts ?? localhostAllowedHostnames();
  const mcp = createMcpHandler(() => createAuditServer(options.repoRoot, { readOnly: true }), {
    legacy: 'reject',
    responseMode: 'json',
    onerror: (err) => console.error('[mcp-audit-server] request rejected:', err.message),
  });

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if ((req.url ?? '/').split('?')[0] !== '/mcp') return sendJson(res, 404, 'Not found');

    const headers = headersOf(req);
    const probe = new Request('http://localhost/mcp', { headers });
    const rejected =
      hostHeaderValidationResponse(probe, allowedHosts) ?? originValidationResponse(probe, allowedOrigins);
    if (rejected) {
      res.writeHead(rejected.status, { 'Content-Type': 'application/json' }).end(await rejected.text());
      return;
    }
    if (req.method !== 'POST') return sendJson(res, 405, 'Method not allowed', { Allow: 'POST' });

    const body = await readBody(req);
    const response = await mcp.fetch(new Request('http://localhost/mcp', { method: 'POST', headers, body }));
    res.writeHead(response.status, Object.fromEntries(response.headers)).end(Buffer.from(await response.arrayBuffer()));
  }

  const server = createServer((req, res) => {
    handle(req, res).catch((err: unknown) => {
      if (err instanceof BodyTooLargeError) return sendJson(res, 413, 'Body too large', { Connection: 'close' });
      console.error('[mcp-audit-server] http request failed', err);
      if (res.headersSent) res.end();
      else sendJson(res, 500, 'Internal server error');
    });
  });
  server.on('close', () => void mcp.close());
  return server;
}

/** Binds to loopback only: the audit tools read the repository, and the endpoint has no authentication. */
export function listenLocal(server: Server, port: number): Promise<AddressInfo> {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server.address() as AddressInfo));
  });
}

async function main() {
  const repoRoot = process.env['MCP_AUDIT_ROOT'] ?? process.cwd();
  const address = await listenLocal(createHttpServer({ repoRoot }), Number(process.env['MCP_HTTP_PORT'] ?? 3333));
  console.error(`[mcp-audit-server] POST http://127.0.0.1:${address.port}/mcp, root=${repoRoot}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err: unknown) => {
    console.error('[mcp-audit-server] fatal', err);
    process.exit(1);
  });
}
