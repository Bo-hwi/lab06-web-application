import { expect, test } from '@playwright/test';
import { mockApi, seriousViolations } from './helpers.js';

test.describe('evidence feed', () => {
  test.beforeEach(async ({ page }) => {
    await mockApi(page);
    await page.goto('/');
  });

  test('renders posts from the API', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1, name: '#JusticeForHimassTanVuu Evidence Feed' })).toBeVisible();
    await expect(page.getByRole('article')).toHaveCount(2);
    await expect(page.getByRole('img', { name: 'SAMPLE scoreboard photo' })).toBeVisible();
  });

  test('Like is a real toggle button with aria-pressed', async ({ page }) => {
    const firstCard = page.getByRole('article').first();
    const like = firstCard.getByRole('button', { name: 'Like' });
    await expect(like).toHaveAttribute('aria-pressed', 'false');
    await like.click();
    await expect(firstCard.getByRole('button', { name: 'Liked' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('is keyboard reachable: Tab reaches the Like button', async ({ page }) => {
    await expect(page.getByRole('article')).toHaveCount(2);
    const like = page.getByRole('article').first().getByRole('button', { name: 'Like' });
    for (let i = 0; i < 25; i += 1) {
      if (await like.evaluate((el) => el === document.activeElement)) break;
      await page.keyboard.press('Tab');
    }
    await expect(like).toBeFocused();
  });

  test('has no serious or critical WCAG violations', async ({ page }) => {
    await expect(page.getByRole('article')).toHaveCount(2);
    expect(await seriousViolations(page)).toEqual([]);
  });
});
