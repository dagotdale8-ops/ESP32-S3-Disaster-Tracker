import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4293';
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  use: {
    baseURL,
    browserName: 'chromium',
    channel: process.env.BROWSER_CHANNEL,
    viewport: { width: 1440, height: 1050 },
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  webServer: {
    env: { PORT: '4293' },
    command: 'node server/start.ts',
    url: baseURL,
    reuseExistingServer: false,
  },
});
