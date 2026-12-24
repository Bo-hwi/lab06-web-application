import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

/** 1x1 transparent PNG so card images never hit the network. */
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

export const SAMPLE_POSTS = [
  {
    _id: '665f00000000000000000001',
    authorUid: 'uid-e2e',
    username: 'E2E Reporter',
    caption: 'SAMPLE scoreboard photo',
    mediaUrl: 'https://res.cloudinary.com/demo/image/upload/v1/evidence-feed/uid-e2e/a.jpg',
    clientRequestId: '0b9a7c2e-1f4d-4c6b-9a8e-2d3f4a5b6c7d',
    verifiedBy: [],
    createdAt: '2026-12-13T10:00:00.000Z',
    updatedAt: '2026-12-13T10:00:00.000Z',
  },
  {
    _id: '665f00000000000000000002',
    authorUid: 'uid-e2e',
    username: 'E2E Reporter',
    caption: 'SAMPLE match log',
    mediaUrl: 'https://res.cloudinary.com/demo/image/upload/v1/evidence-feed/uid-e2e/b.jpg',
    clientRequestId: '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f',
    verifiedBy: ['uid-other'],
    createdAt: '2026-12-12T10:00:00.000Z',
    updatedAt: '2026-12-12T10:00:00.000Z',
  },
];

export async function mockApi(page: Page, posts: unknown[] = SAMPLE_POSTS): Promise<void> {
  await page.route('**/api/v2/posts', (route) => route.fulfill({ json: posts }));
  await page.route('**/api/v2/petition', (route) => route.fulfill({ json: { key: 'petition', count: 41 } }));
  await page.route('**/api/v2/matchdays/*/reactions', (route) =>
    route.fulfill({
      json: ['proud', 'gutted', 'angry', 'hopeful'].map((kind) => ({ key: `reaction:md-10:${kind}`, count: 3 })),
    }),
  );
  await page.route('https://res.cloudinary.com/**', (route) => route.fulfill({ body: PIXEL, contentType: 'image/png' }));
}

/** axe-core with WCAG 2.2 AA tags; returns only serious and critical violations. */
export async function seriousViolations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return results.violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => `${violation.id}: ${violation.help}`);
}
