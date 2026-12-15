import { expect, test } from '@playwright/test';
import type { Page, Route } from '@playwright/test';

// SAMPLE fixtures: not real evidence. Shape matches PostSchema in apps/web/src/types/post.ts.
const SAMPLE_POSTS = [
  {
    _id: '665f00000000000000000001',
    authorUid: 'uid-sample-1',
    username: 'sample_reporter',
    caption: 'SAMPLE: timeline screenshot',
    mediaUrl: 'https://res.cloudinary.com/demo/image/upload/sample-1.png',
    createdAt: '2026-12-01T08:00:00.000Z',
  },
  {
    _id: '665f00000000000000000002',
    authorUid: 'uid-sample-2',
    username: 'sample_witness',
    caption: 'SAMPLE: chat log excerpt',
    mediaUrl: 'https://res.cloudinary.com/demo/image/upload/sample-2.png',
    createdAt: '2026-12-02T09:30:00.000Z',
  },
];

// 1x1 transparent PNG so <img> elements load without touching the real CDN.
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

async function isolateNetwork(page: Page, feed: (route: Route) => Promise<void>) {
  // Any request leaving 127.0.0.1 that is not explicitly mocked is aborted: the test is hermetic.
  await page.route(
    (url) => url.hostname !== '127.0.0.1',
    (route) => route.abort(),
  );
  await page.route('https://res.cloudinary.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }),
  );
  await page.route('**/api/v2/posts', feed);
}

function collectConsoleProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') problems.push(`${msg.type()}: ${msg.text()}`);
  });
  page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`));
  return problems;
}

test('renders the mocked feed and toggles Like with aria-pressed', async ({ page }) => {
  const problems = collectConsoleProblems(page);
  await isolateNetwork(page, (route) => route.fulfill({ status: 200, json: SAMPLE_POSTS }));

  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1 })).toContainText('Evidence Feed');
  const feed = page.getByRole('region', { name: 'Evidence posts' });
  await expect(feed.getByRole('article')).toHaveCount(2);

  const like = page.getByRole('button', { name: 'Like evidence from sample_reporter' });
  await expect(like).toHaveAttribute('aria-pressed', 'false');
  await like.click();

  const unlike = page.getByRole('button', { name: 'Unlike evidence from sample_reporter' });
  await expect(unlike).toHaveAttribute('aria-pressed', 'true');
  await expect(unlike).toHaveText('Liked');

  // Keyboard path: Space on the focused native <button> toggles it back (WCAG 2.1.1).
  await unlike.focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Like evidence from sample_reporter' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );

  expect(problems).toEqual([]);
});

test('shows an accessible error when the feed request fails', async ({ page }) => {
  await isolateNetwork(page, (route) => route.fulfill({ status: 500, json: { error: 'boom' } }));

  await page.goto('/');

  await expect(page.getByRole('alert')).toContainText('Could not load the feed (HTTP 500)');
  await expect(page.getByRole('article')).toHaveCount(0);
});
