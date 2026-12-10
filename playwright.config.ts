import { defineConfig, devices } from '@playwright/test';

// Runs the real, built site in a real browser.  `npm run test:e2e`
// In CI the browser comes from `npx playwright install chromium`.
// Locally you can point to an installed Chrome:  CHROME_PATH=/usr/bin/google-chrome npm run test:e2e
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: 'http://localhost:4173', serviceWorkers: 'allow' },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: {
          executablePath: process.env.CHROME_PATH || undefined,
          args: process.env.PW_NO_SANDBOX ? ['--no-sandbox'] : [],
        },
      },
    },
  ],
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
