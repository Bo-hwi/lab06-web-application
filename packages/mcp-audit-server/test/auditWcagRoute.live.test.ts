import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { chromium } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { auditWcagRoute } from '../src/tools/auditWcagRoute.js';

// Runs only where a Playwright Chromium is installed (`npx playwright install chromium`), e.g. locally and in CI.
const hasChromium = existsSync(chromium.executablePath());

const FIXTURE = `<!doctype html>
<html lang="en">
  <head><title>Fixture</title></head>
  <body>
    <main>
      <h1>Evidence</h1>
      <div class="post__option" onclick="share()">Share</div>
      <button></button>
      <img src="evidence.png">
    </main>
  </body>
</html>`;

describe.skipIf(!hasChromium)('audit_wcag_route in a real browser', () => {
  const server = createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(FIXTURE);
  });
  let url = '';

  beforeAll(async () => {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('reports the unlabelled button and the image without alt, with an ARIA snapshot', async () => {
    const result = await auditWcagRoute(url);
    const ids = result.violations.map((violation) => violation.id);

    expect(ids).toContain('button-name');
    expect(ids).toContain('image-alt');
    expect(result.violationCount).toBe(result.violations.length);
    expect(result.ariaSnapshot).toContain('heading "Evidence"');
  });
});
