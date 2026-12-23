import { expect, test } from '@playwright/test';
import { mockApi, seriousViolations } from './helpers.js';

test.describe('Man Dan FC tracker', () => {
  test.beforeEach(async ({ page }) => {
    await mockApi(page);
  });

  test('is reachable from the main navigation', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Man Dan FC tracker' }).click();
    await expect(page).toHaveURL(/\/man-dan$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Man Dan FC crisis tracker' })).toBeVisible();
  });

  test('deep link shows the streak and the second-from-bottom row', async ({ page }) => {
    await page.goto('/man-dan');
    await expect(page.getByText('consecutive losses')).toContainText('4 consecutive losses');
    const row = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: /Man Dan FC/ }) });
    await expect(row).toContainText('(2nd from bottom)');
    await expect(row).toContainText('Down 1');
    await expect(page.getByText('Fictional sample fixtures.')).toBeVisible();
  });

  test('has no serious or critical WCAG violations', async ({ page }) => {
    await page.goto('/man-dan');
    await expect(page.getByRole('table')).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
  });
});
