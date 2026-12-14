import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
    // mongodb-memory-server downloads a MongoDB binary on first run
    hookTimeout: 120_000,
  },
});
