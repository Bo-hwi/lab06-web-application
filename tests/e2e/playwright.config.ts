import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const executablePath = process.env['PW_CHROMIUM_EXECUTABLE'];

export default defineConfig({
  testDir: './specs',
  fullyParallel: true,
  forbidOnly: Boolean(process.env['CI']),
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], ...(executablePath ? { launchOptions: { executablePath } } : {}) },
    },
  ],
  // Production build served by `vite preview`. Firebase and Pusher are switched off so the suite needs no secrets;
  // every API call is mocked inside the specs with page.route.
  webServer: {
    command: `npm run build -w apps/web && npm run preview -w apps/web -- --port ${PORT} --strictPort`,
    cwd: '../..',
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env['CI'],
    timeout: 120_000,
    env: {
      VITE_API_BASE_URL: '',
      VITE_FIREBASE_API_KEY: '',
      VITE_FIREBASE_AUTH_DOMAIN: '',
      VITE_FIREBASE_PROJECT_ID: '',
      VITE_FIREBASE_APP_ID: '',
      VITE_PUSHER_KEY: '',
      VITE_PUSHER_CLUSTER: '',
      VITE_SENTRY_DSN: '',
    },
  },
});
