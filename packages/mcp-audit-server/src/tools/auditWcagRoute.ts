import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright';
import { z } from 'zod';
import { ToolInputError } from '../paths.js';

export const AuditWcagRouteInput = z.object({
  url: z.url().describe('Local page to audit, e.g. http://localhost:5173/'),
});

export const WcagViolationSchema = z.object({
  id: z.string(),
  impact: z.string(),
  help: z.string(),
  targets: z.array(z.string()),
});

export const AuditWcagRouteOutput = z.object({
  url: z.string(),
  violationCount: z.number().int(),
  violations: z.array(WcagViolationSchema),
  ariaSnapshot: z.string(),
});

export type AuditWcagRouteResult = z.infer<typeof AuditWcagRouteOutput>;

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Only local dev servers may be opened: the tool must not become an SSRF proxy to the internet or the LAN. */
export function assertLocalUrl(raw: string): URL {
  const url = new URL(raw);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new ToolInputError('Only http(s) URLs are allowed');
  if (!LOCAL_HOSTS.has(url.hostname)) throw new ToolInputError(`Only localhost URLs are allowed, got ${url.hostname}`);
  return url;
}

export async function auditWcagRoute(rawUrl: string): Promise<AuditWcagRouteResult> {
  const url = assertLocalUrl(rawUrl);
  const browser = await chromium.launch({ headless: true });
  try {
    // @axe-core/playwright only works with pages created from an explicit context.
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(url.href, { waitUntil: 'networkidle', timeout: 15_000 });
    // page.accessibility.snapshot() (slide 31) no longer exists in Playwright; ariaSnapshot() replaces it.
    const ariaSnapshot = await page.locator('body').ariaSnapshot();
    const axe = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    const violations = axe.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact ?? 'unknown',
      help: violation.help,
      targets: violation.nodes.flatMap((node) => node.target.map((target) => String(target))),
    }));
    return { url: url.href, violationCount: violations.length, violations, ariaSnapshot };
  } finally {
    await browser.close();
  }
}
