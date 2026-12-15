import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { pathToFileURL } from 'node:url';
import { NodeStreamableHTTPServerTransport, localhostHostValidation, originValidation } from '@modelcontextprotocol/node';
import { createAuditServer } from './server.js';

/** Browser origins allowed to call the server (hostname only, any port). */
export const DEFAULT_ALLOWED_ORIGIN_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

export interface HttpServerOptions {
  repoRoot: string;
  allowedOriginHosts?: string[];
}

/**
 * Streamable HTTP transport, stateless (one server + transport per request, as in the 2026-07-28 spec).
 * Guards from @modelcontextprotocol/node run first and answer 403 themselves:
 * - Host header must be localhost / 127.0.0.1 / [::1] (DNS rebinding protection).
 * - Origin, when present, must be in the allowlist; requests without Origin (non-browser clients) pass.
 */
export function createHttpServer({ repoRoot, allowedOriginHosts = DEFAULT_ALLOWED_ORIGIN_HOSTS }: HttpServerOptions): Server {
  const validateHost = localhostHostValidation();
  const validateOrigin = originValidation(allowedOriginHosts);

  return createServer((req, res) => {
    const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
    if (pathname !== '/mcp') {
      res.writeHead(404, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: 'Not found' }));
      return;
    }
    if (!validateHost(req, res)) return;
    if (!validateOrigin(req, res)) return;

    const server = createAuditServer(repoRoot);
    const transport = new NodeStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => {
      void transport.close();
      void server.close();
    });

    server
      .connect(transport)
      .then(() => transport.handleRequest(req, res))
      .catch((err: unknown) => {
        console.error('[mcp-audit-server] http request failed', err);
        if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Internal server error' }));
      });
  });
}

/** Binds to loopback only. Never 0.0.0.0: the audit tools read the local repository. */
export function listenLocal(server: Server, port: number): Promise<AddressInfo> {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server.address() as AddressInfo));
  });
}

async function main() {
  const repoRoot = process.env['MCP_AUDIT_ROOT'] ?? process.cwd();
  const port = Number(process.env['MCP_HTTP_PORT'] ?? 3333);
  const address = await listenLocal(createHttpServer({ repoRoot }), port);
  console.error(`[mcp-audit-server] Streamable HTTP on http://${address.address}:${address.port}/mcp, root=${repoRoot}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err: unknown) => {
    console.error('[mcp-audit-server] fatal', err);
    process.exit(1);
  });
}
