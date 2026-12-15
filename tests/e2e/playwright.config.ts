import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;

// Optional local override (e.g. a system Chrome) when Playwright's own browser is not installed.
// CI installs Chromium with `npx playwright install --with-deps chromium` and leaves this unset.
const executablePath = process.env.PW_CHROMIUM_PATH;

export default defineConfig({
  testDir: './specs',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(executablePath ? { launchOptions: { executablePath } } : {}),
      },
    },
  ],
  // The production bundle is served by `vite preview`; the API is mocked per test with page.route,
  // so CI needs no MongoDB, Firebase, Pusher or Cloudinary credentials.
  webServer: {
    command: `npm run build -w @lab06/web && npm run preview -w @lab06/web -- --host 127.0.0.1 --strictPort`,
    cwd: '../..',
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
