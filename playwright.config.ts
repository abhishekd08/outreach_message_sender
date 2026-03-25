import { defineConfig, devices } from '@playwright/test';

/**
 * Default Playwright test timeout is 30s; this automation uses long deliberate waits
 * (humanIdle) and can run for a long time. timeout: 0 disables the per-test limit.
 */
export default defineConfig({
  testDir: './tests',
  timeout: 0,
  expect: {
    timeout: 30_000,
  },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: 'html',
  use: {
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
