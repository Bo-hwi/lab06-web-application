import { chromium } from 'playwright';
import { z } from 'zod';
import { ToolInputError } from '../paths.js';
import { assertLocalUrl } from './auditWcagRoute.js';

/** "Good" limits from web.dev. */
export const LCP_GOOD_MS = 2500;
export const INP_GOOD_MS = 200;

export const MeasureWebVitalsInput = z.object({
  url: z.url().describe('Local page to measure, e.g. http://localhost:4173/'),
});

export const MeasureWebVitalsOutput = z.object({
  url: z.string(),
  lcpMs: z.number().describe('Largest Contentful Paint'),
  interactionMs: z.number().describe('Slowest of five Tab presses, a lab stand-in for INP. 16 means 16 ms or less'),
});

export type MeasureWebVitalsResult = z.infer<typeof MeasureWebVitalsOutput>;

/** Lab numbers from one unthrottled load: good for spotting a regression, not a replacement for field data. */
export async function measureWebVitals(rawUrl: string): Promise<MeasureWebVitalsResult> {
  const url = assertLocalUrl(rawUrl);
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext();
    // The first paint of a cold browser can take a second. Spend it on a throwaway page, not on the measurement.
    const warmUp = await context.newPage();
    await warmUp.setContent('<h1>warm-up</h1>');
    await warmUp.screenshot();
    await warmUp.close();

    const page = await context.newPage();
    await page.addInitScript(`
      window.__vitals = { lcp: 0, interaction: 16 };
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) window.__vitals.lcp = entry.startTime;
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.interactionId) window.__vitals.interaction = Math.max(window.__vitals.interaction, entry.duration);
        }
      }).observe({ type: 'event', durationThreshold: 16, buffered: true });
    `);
    await page.goto(url.href, { waitUntil: 'networkidle', timeout: 15_000 });
    // LCP stops at the first input, so read it before pressing a key. Tab changes nothing on the page.
    await page
      .waitForFunction('window.__vitals.lcp > 0', undefined, { timeout: 5_000 })
      .catch(() => Promise.reject(new ToolInputError('The page reported no Largest Contentful Paint')));
    await page.waitForTimeout(500); // Late content may still replace the first candidate.
    const lcpMs = Number(await page.evaluate('window.__vitals.lcp'));
    for (let i = 0; i < 5; i += 1) await page.keyboard.press('Tab');
    await page.waitForTimeout(300);
    const interactionMs = Number(await page.evaluate('window.__vitals.interaction'));
    return { url: url.href, lcpMs: Math.round(lcpMs), interactionMs: Math.round(interactionMs) };
  } finally {
    await browser.close();
  }
}
