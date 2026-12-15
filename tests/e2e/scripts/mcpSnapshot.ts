/**
 * Sprint 3 browser verification (slide 17): drive the Sprint 1 feed through the Playwright MCP server and save its
 * accessibility snapshot. Uses the same server as `.mcp.json` (`@playwright/mcp@0.0.87`), but as a pinned devDependency.
 *
 * - The production bundle (`apps/web/dist`) is served by Vite's preview API on 127.0.0.1:4174.
 * - `/api` is proxied to a local mock that returns SAMPLE posts, so no database or credentials are needed.
 * - Output: docs/exercise-3/screenshots/sprint3-feed-snapshot.md
 *
 * Browser: Playwright MCP defaults to the installed Google Chrome. Set PW_CHROMIUM_PATH to use another executable.
 */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { preview } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');
const outFile = resolve(repoRoot, 'docs/exercise-3/screenshots/sprint3-feed-snapshot.md');
const PREVIEW_PORT = 4174;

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

async function startMockApi() {
  const server = createServer((req, res) => {
    const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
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
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  return server;
}

function textOf(result: unknown): string {
  const content = (result as { content?: Array<{ type: string; text?: string }> }).content ?? [];
  return content
    .filter((part) => part.type === 'text')
    .map((part) => part.text ?? '')
    .join('\n');
}

const api = await startMockApi();
const apiOrigin = `http://127.0.0.1:${(api.address() as AddressInfo).port}`;

const web = await preview({
  root: resolve(repoRoot, 'apps/web'),
  configFile: resolve(repoRoot, 'apps/web/vite.config.ts'),
  logLevel: 'warn',
  preview: { host: '127.0.0.1', port: PREVIEW_PORT, strictPort: true, proxy: { '/api': apiOrigin } },
});
const feedUrl = `http://127.0.0.1:${PREVIEW_PORT}/`;

const require = createRequire(import.meta.url);
// The package exports only `.` and `./package.json`; locate the bin through package.json.
const mcpCli = resolve(dirname(require.resolve('@playwright/mcp/package.json')), 'cli.js');
const browserArgs = process.env.PW_CHROMIUM_PATH ? ['--executable-path', process.env.PW_CHROMIUM_PATH] : [];

const transport = new StdioClientTransport({
  command: process.execPath,
  args: [mcpCli, '--headless', '--isolated', ...browserArgs],
  stderr: 'inherit',
});
const client = new Client({ name: 'lab06-snapshot', version: '1.0.0' });

let exitCode: number;
try {
  await client.connect(transport);
  const tools = (await client.listTools()).tools.map((tool) => tool.name);
  for (const required of ['browser_navigate', 'browser_wait_for', 'browser_snapshot', 'browser_click', 'browser_console_messages']) {
    if (!tools.includes(required)) throw new Error(`Playwright MCP does not expose ${required}`);
  }

  await client.callTool({ name: 'browser_navigate', arguments: { url: feedUrl } });
  await client.callTool({ name: 'browser_wait_for', arguments: { text: 'sample_reporter' } });
  const snapshot = textOf(await client.callTool({ name: 'browser_snapshot', arguments: {} }));

  // Press Like through MCP using the element ref from the snapshot, then re-read the tree.
  const likeRef = /- button "Like evidence from sample_reporter" \[ref=(e\d+)\]/.exec(snapshot)?.[1];
  if (!likeRef) throw new Error('Like button ref not found in snapshot');
  const clickResult = await client.callTool({
    name: 'browser_click',
    // @playwright/mcp 0.0.87 schema: `target` (required) is the snapshot ref; `element` is only a description.
    arguments: { element: 'Like evidence from sample_reporter button', target: likeRef },
  });
  if ((clickResult as { isError?: boolean }).isError) throw new Error(`browser_click failed: ${textOf(clickResult)}`);
  const afterClick = textOf(await client.callTool({ name: 'browser_snapshot', arguments: {} }));
  const consoleLog = textOf(await client.callTool({ name: 'browser_console_messages', arguments: {} }));

  // Accessibility checks on the live DOM snapshot (the same tree a screen reader receives).
  const buttons = snapshot.match(/- button "[^"]*"/g) ?? [];
  const unnamedButtons = snapshot.match(/- button(?: \[|:|$)/gm) ?? [];
  const checks = [
    { name: 'feed region and heading present', pass: snapshot.includes('region "Evidence posts"') },
    { name: '2 SAMPLE posts rendered as articles', pass: (snapshot.match(/- article/g) ?? []).length === 2 },
    { name: 'every button has an accessible name', pass: unnamedButtons.length === 0 },
    { name: 'no clickable generic elements (div with click handler)', pass: !/- generic[^\n]*\[cursor=pointer\]/.test(snapshot) },
    {
      name: 'Like toggles to pressed via MCP click',
      pass: /- button "Unlike evidence from sample_reporter"[^\n]*\[pressed\]/.test(afterClick),
    },
    { name: 'no console errors', pass: !/\[ERROR\]/.test(consoleLog) },
  ];
  exitCode = checks.every((check) => check.pass) ? 0 : 1;

  const report = [
    '# Sprint 3 - Playwright MCP snapshot of the Sprint 1 feed',
    '',
    `Generated by \`npm run snapshot:mcp -w @lab06/e2e\` at ${new Date().toISOString()}.`,
    `Server: \`@playwright/mcp@0.0.87\` over stdio. Page: \`${feedUrl}\` (production build, \`/api\` mocked with SAMPLE posts).`,
    '',
    '## Checks',
    '',
    '| Check | Result |',
    '|---|---|',
    ...checks.map((check) => `| ${check.name} | ${check.pass ? 'PASS' : 'FAIL'} |`),
    '',
    `Buttons in snapshot: ${buttons.length}. Unnamed buttons: ${unnamedButtons.length}.`,
    '',
    '## Raw `browser_snapshot` output (initial load)',
    '',
    '````text',
    snapshot.trim(),
    '````',
    '',
    '## Like button after `browser_click`',
    '',
    '````text',
    afterClick.split('\n').filter((line) => line.includes('sample_reporter')).join('\n'),
    '````',
    '',
    '## `browser_console_messages`',
    '',
    '````text',
    consoleLog.trim() || '(empty)',
    '````',
    '',
  ].join('\n');

  await mkdir(dirname(outFile), { recursive: true });
  await writeFile(outFile, report, 'utf8');
  for (const check of checks) console.log(`${check.pass ? 'PASS' : 'FAIL'}  ${check.name}`);
  console.log(`buttons=${buttons.length} unnamed=${unnamedButtons.length}`);
  console.log(`snapshot written to ${outFile}`);
} catch (error) {
  console.error(error);
  exitCode = 1;
} finally {
  await client.close().catch(() => undefined);
  await web.close();
  api.close();
}
process.exit(exitCode);
