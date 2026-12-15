/**
 * Shared harness for the MCP browser scripts: serves the production build of apps/web with Vite's preview API and
 * proxies `/api` to a local mock that returns SAMPLE posts. No database or credentials are needed.
 */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

// 1x1 transparent PNG.
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

function samplePosts(origin: string) {
  return [
    {
      _id: '665f00000000000000000001',
      authorUid: 'uid-sample-1',
      username: 'sample_reporter',
      caption: 'SAMPLE: timeline screenshot',
      mediaUrl: `${origin}/media/sample-1.png`,
      createdAt: '2026-12-01T08:00:00.000Z',
    },
    {
      _id: '665f00000000000000000002',
      authorUid: 'uid-sample-2',
      username: 'sample_witness',
      caption: 'SAMPLE: chat log excerpt',
      mediaUrl: `${origin}/media/sample-2.png`,
      createdAt: '2026-12-02T09:30:00.000Z',
    },
  ];
}

export async function startFeed(port: number) {
  const api = createServer((req, res) => {
    const origin = `http://127.0.0.1:${(api.address() as AddressInfo).port}`;
    if (req.method === 'GET' && req.url === '/api/v2/posts') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(samplePosts(origin)));
    } else if (req.method === 'GET' && req.url?.startsWith('/media/')) {
      res.writeHead(200, { 'content-type': 'image/png' });
      res.end(PIXEL);
    } else {
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'not mocked' }));
    }
  });
  await new Promise<void>((done) => api.listen(0, '127.0.0.1', done));
  const apiOrigin = `http://127.0.0.1:${(api.address() as AddressInfo).port}`;

  const web = await preview({
    root: resolve(repoRoot, 'apps/web'),
    configFile: resolve(repoRoot, 'apps/web/vite.config.ts'),
    logLevel: 'warn',
    preview: { host: '127.0.0.1', port, strictPort: true, proxy: { '/api': apiOrigin } },
  });

  return {
    feedUrl: `http://127.0.0.1:${port}/`,
    async close() {
      await web.close();
      api.close();
    },
  };
}

export function textOf(result: unknown): string {
  const content = (result as { content?: Array<{ type: string; text?: string }> }).content ?? [];
  return content
    .filter((part) => part.type === 'text')
    .map((part) => part.text ?? '')
    .join('\n');
}

export function isToolError(result: unknown): boolean {
  return (result as { isError?: boolean }).isError === true;
}
