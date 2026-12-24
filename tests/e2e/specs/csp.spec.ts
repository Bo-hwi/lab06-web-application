import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { mockApi } from './helpers.js';

interface VercelConfig {
  headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
}

const config = JSON.parse(
  readFileSync(new URL('../../../apps/web/vercel.json', import.meta.url), 'utf8'),
) as VercelConfig;
const headers = new Map(config.headers.flatMap((rule) => rule.headers).map(({ key, value }) => [key, value]));
const policy = headers.get('Content-Security-Policy-Report-Only') ?? headers.get('Content-Security-Policy') ?? '';

/** Serves the built page with the Vercel policy enforced, so anything it would block really fails here. */
async function enforcePolicy(page: Page): Promise<string[]> {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) violations.push(message.text());
  });
  await page.route(
    (url) => url.port === '4173' && !url.pathname.startsWith('/assets/'),
    async (route) => {
      if (route.request().resourceType() !== 'document') return route.fallback();
      const response = await route.fetch();
      await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': policy } });
    },
  );
  await mockApi(page);
  return violations;
}

test.describe('Vercel security headers', () => {
  test('HSTS, nosniff and the referrer policy are configured', () => {
    expect(headers.get('Strict-Transport-Security')).toBe('max-age=63072000; includeSubDomains; preload');
    expect(headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
  });

  for (const path of ['/', '/man-dan', '/dossier/himass', '/reels']) {
    test(`${path} works with the policy enforced`, async ({ page }) => {
      const violations = await enforcePolicy(page);
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      if (path === '/') await expect(page.getByRole('img', { name: 'SAMPLE scoreboard photo' })).toBeVisible();
      if (path === '/reels') {
        // Readable metadata proves that the policy lets the clip load.
        await expect.poll(() => page.locator('video').first().evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(0);
      }
      expect(violations).toEqual([]);
    });
  }

  test('the policy allows the app integrations and blocks an unknown origin', async ({ page }) => {
    await enforcePolicy(page);
    await page.route(/onrender\.com|cloudinary\.com|googleapis\.com|sentry\.io|evil\.example/, (route) =>
      route.fulfill({ status: 200, body: 'ok', headers: { 'access-control-allow-origin': '*' } }),
    );
    await page.goto('/');
    const connects = (url: string) =>
      page.evaluate((target) => fetch(target).then(() => true, () => false), url);

    expect(await connects('https://lab06-api.onrender.com/api/health')).toBe(true);
    expect(await connects('https://api.cloudinary.com/v1_1/demo/image/upload')).toBe(true);
    expect(await connects('https://identitytoolkit.googleapis.com/v1/accounts')).toBe(true);
    // Sentry is off in this build (no DSN), so its origin is checked explicitly (audit B3-4).
    expect(await connects('https://o1.ingest.us.sentry.io/api/1/envelope/')).toBe(true);
    expect(await connects('https://evil.example/collect')).toBe(false);
  });
});
