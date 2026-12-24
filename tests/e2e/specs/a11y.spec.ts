import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { mockApi, seriousViolations } from './helpers.js';

const TARGETS = 'a[href], button, input, textarea, select, [tabindex="0"]';

/** Opens the feed with a refused post saved on the device, so the "Not posted" card is on the page. */
async function openFeedWithFailedCard(page: Page): Promise<void> {
  await mockApi(page);
  await page.goto('/');
  await expect(page.getByRole('article')).toHaveCount(2); // The app has created its database by now.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('evidence-feed');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction('submissions', 'readwrite');
          tx.objectStore('submissions').put({
            clientRequestId: 'req-a11y',
            uid: 'uid-e2e',
            username: 'E2E Reporter',
            caption: 'SAMPLE refused photo',
            mimeType: 'image/png',
            bytes: new ArrayBuffer(8),
            queuedAt: 1,
            reason: 'failed',
            error: 'Image upload failed with status 400',
          });
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
  await page.reload();
  await expect(page.getByText('Not posted')).toBeVisible();
}

/**
 * Tabs through one full cycle: first until focus leaves the document (the start depends on earlier clicks), then
 * from one edge of the page to the other. `left` is false when focus never gets out, i.e. a keyboard trap.
 */
async function tabThrough(page: Page, key: 'Tab' | 'Shift+Tab') {
  const stops: Array<{ id: number; name: string; outline: number }> = [];
  let atEdge = false;
  for (let i = 0; i < 120; i += 1) {
    await page.keyboard.press(key);
    const stop = await page.evaluate((selector) => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const style = getComputedStyle(el);
      return {
        id: [...document.querySelectorAll(selector)].indexOf(el),
        name: `${el.tagName} ${el.textContent?.trim().slice(0, 30) ?? ''}`,
        outline: style.outlineStyle === 'none' ? 0 : parseFloat(style.outlineWidth),
      };
    }, TARGETS);
    if (!stop && atEdge) return { stops, left: true };
    if (!stop) atEdge = true;
    else if (atEdge) stops.push(stop);
  }
  return { stops, left: false };
}

const PAGES: Array<[string, (page: Page) => Promise<void>]> = [
  [
    'feed with a failed card and an open story',
    async (page) => {
      await openFeedWithFailedCard(page);
      await page.getByRole('button', { name: /Bans announced/ }).click();
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    },
  ],
  [
    'tracker',
    async (page) => {
      await mockApi(page);
      await page.goto('/man-dan');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    },
  ],
  [
    'dossier',
    async (page) => {
      await mockApi(page);
      await page.goto('/dossier/himass');
      await expect(page.getByText('41')).toBeVisible();
    },
  ],
  [
    'dossier on a phone with the drawer open',
    async (page) => {
      await page.setViewportSize({ width: 360, height: 740 });
      await mockApi(page);
      await page.goto('/dossier/himass');
      await page.getByRole('button', { name: 'All dossiers' }).click();
      await expect(page.getByRole('link', { name: 'TanVuu' })).toBeInViewport({ ratio: 1 });
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    },
  ],
  [
    'reels',
    async (page) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/reels');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    },
  ],
];

for (const [name, open] of PAGES) {
  test.describe(`accessibility: ${name}`, () => {
    test.beforeEach(async ({ page }) => open(page));

    test('every interactive target is at least 44x44 px', async ({ page }) => {
      const small = await page.locator(TARGETS).evaluateAll((elements) =>
        elements
          .filter((el) => el.checkVisibility())
          .map((el) => ({ el, box: el.getBoundingClientRect() }))
          .filter(({ box }) => box.width < 43.99 || box.height < 43.99)
          .map(({ el, box }) => `${el.tagName} "${el.textContent}" ${box.width.toFixed(0)}x${box.height.toFixed(0)}`),
      );
      expect(small).toEqual([]);
    });

    for (const key of ['Tab', 'Shift+Tab'] as const) {
      test(`${key} visits every control once, with a visible ring, and leaves the page`, async ({ page }) => {
        const expected = await page
          .locator(TARGETS)
          .evaluateAll((elements) => elements.flatMap((el, i) => (el.checkVisibility() && !el.matches(':disabled') ? [i] : [])));
        const { stops, left } = await tabThrough(page, key);
        expect(left).toBe(true);
        expect(stops.map((stop) => stop.id).filter((id) => id >= 0).sort((a, b) => a - b)).toEqual(expected);
        expect(stops.filter((stop) => stop.outline < 2)).toEqual([]);
      });
    }

    test('has no serious or critical WCAG violations, including contrast', async ({ page }) => {
      expect(await seriousViolations(page)).toEqual([]);
    });
  });
}
