import { defineConfig } from '@playwright/test';
// CHROME_PATH lets the tests use an already-installed Chromium (handy offline). In CI, `npx playwright install chromium` is enough.
const exe = process.env.CHROME_PATH;
export default defineConfig({
  testDir: 'tests/e2e', fullyParallel: true, workers: process.env.CI ? 2 : 3, retries: process.env.CI ? 1 : 0, reporter: [['list']],
  use: { baseURL: 'http://localhost:4321', reducedMotion: 'reduce', ...(exe ? { launchOptions: { executablePath: exe } } : {}) },
  webServer: { command: 'npx tsx scripts/serve.ts', url: 'http://localhost:4321/', reuseExistingServer: false, timeout: 60_000, env: { PORT: '4321', TEST_MODE: '1', MIN_FILL_MS: '0', RATE_LIMIT_MAX: '5', QUIET: '1', SMTP_PASS: '' } },
});
