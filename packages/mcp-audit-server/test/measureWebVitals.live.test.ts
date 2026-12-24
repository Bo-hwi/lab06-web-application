import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { chromium } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { measureWebVitals } from '../src/tools/measureWebVitals.js';

const hasChromium = existsSync(chromium.executablePath());

/** `/slow` paints its heading after 600 ms and blocks for 150 ms on every key press. */
const page = (slow: boolean) => `<!doctype html><html lang="en"><title>Fixture</title><body><button>Go</button><script>
  setTimeout(() => { document.body.insertAdjacentHTML('beforeend', '<h1>Evidence heading</h1>'); }, ${slow ? 600 : 0});
  ${slow ? "addEventListener('keydown', () => { const end = performance.now() + 150; while (performance.now() < end); });" : ''}
</script></body></html>`;

describe.skipIf(!hasChromium)('measure_web_vitals in a real browser', () => {
  const server = createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(page(req.url === '/slow'));
  });
  let origin = '';

  beforeAll(async () => {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => server.close());

  it('sees a late paint and a blocked key press', async () => {
    const slow = await measureWebVitals(`${origin}/slow`);
    expect(slow.lcpMs).toBeGreaterThanOrEqual(600);
    expect(slow.interactionMs).toBeGreaterThanOrEqual(144);
  }, 30_000);

  it('reports a fast page', async () => {
    const fast = await measureWebVitals(`${origin}/fast`);
    expect(fast.lcpMs).toBeGreaterThan(0);
    expect(fast.interactionMs).toBeLessThan(144);
  }, 30_000);
});
