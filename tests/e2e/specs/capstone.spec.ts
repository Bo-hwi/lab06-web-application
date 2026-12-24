import { expect, test } from '@playwright/test';
import { mockApi } from './helpers.js';

test.describe('dossier drawer', () => {
  test('slides on a narrow screen, closes with Escape and returns focus', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await mockApi(page);
    await page.goto('/dossier/himass');
    const link = page.getByRole('link', { name: 'TanVuu' });
    const toggle = page.getByRole('button', { name: 'All dossiers' });
    await expect(link).toBeHidden();

    await toggle.click();
    await expect(link).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(link).toBeHidden();
    await expect(toggle).toBeFocused();

    await toggle.click();
    await link.click();
    await expect(page).toHaveURL(/\/dossier\/tanvuu$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Dossier: TanVuu' })).toBeVisible();
  });

  test('is a permanent column on a wide screen', async ({ page }) => {
    await mockApi(page);
    await page.goto('/dossier/himass');
    await expect(page.getByRole('link', { name: 'TanVuu' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'All dossiers' })).toBeHidden();
  });
});

test.describe('reels', () => {
  test('plays in view, drives the HUD, and stays paused after the viewer pauses', async ({ page }) => {
    await page.goto('/reels');
    const reel = page.getByRole('article').first();
    const video = reel.locator('video');
    await video.scrollIntoViewIfNeeded();
    const paused = () => video.evaluate((v: HTMLVideoElement) => v.paused);

    await expect.poll(paused).toBe(false);
    await expect(reel.locator('dd').first()).toHaveText(/^\d\.\d°$/);
    await expect(reel.locator('dd').nth(2)).toHaveText(/^\d+$/);

    await reel.getByRole('button', { name: /Pause/ }).click();
    await expect.poll(paused).toBe(true);
    await page.getByRole('article').nth(1).scrollIntoViewIfNeeded();
    await video.scrollIntoViewIfNeeded();
    await expect(reel.getByRole('button', { name: /Play/ })).toBeVisible();
    expect(await paused()).toBe(true);
  });

  test('does not autoplay when the user prefers reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/reels');
    const video = page.locator('video').first();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(0);
    expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  });
});

test('an agent cannot sign the petition when the user presses Escape', async ({ page }) => {
  await mockApi(page);
  const writes: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET') writes.push(request.url());
  });
  await page.addInitScript(() => {
    const tools = new Map<string, { execute: (input: unknown) => Promise<string> }>();
    Object.assign(window, { agentTools: tools });
    Object.assign(document, {
      modelContext: { registerTool: (tool: { name: string; execute: (input: unknown) => Promise<string> }) => tools.set(tool.name, tool) },
    });
  });
  await page.goto('/dossier/himass');
  const result = page.evaluate(() => {
    const { agentTools } = window as unknown as { agentTools: Map<string, { execute: (input: unknown) => Promise<string> }> };
    return agentTools.get('sign_petition')?.execute({}).catch((err: Error) => err.message);
  });
  await expect(page.getByRole('dialog', { name: 'Approve agent action?' })).toBeVisible();
  await page.keyboard.press('Escape');
  expect(await result).toBe('Action canceled by user');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(writes).toEqual([]);
});
