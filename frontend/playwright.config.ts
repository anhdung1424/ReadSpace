import { defineConfig, devices } from '@playwright/test'

/**
 * Critical E2E flows (docs/10_TEST_STRATEGY.md §4).
 * Requires the API on :8000 (migrated + seeded) and the Vite dev server on :5173.
 * Uses the locally installed Microsoft Edge by default; set PW_CHANNEL=chromium
 * after `npx playwright install chromium` to use the bundled browser instead.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    trace: 'retain-on-failure',
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL ?? 'msedge' },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
})
