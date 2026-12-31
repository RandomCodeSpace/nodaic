import { defineConfig, devices } from '@playwright/test';

// Set APP_PORT or DOCS_PORT if a port is in use on your machine.
const port = Number(process.env['APP_PORT'] ?? 4180);
const docsPort = Number(process.env['DOCS_PORT'] ?? 4181);

export default defineConfig({
  testDir: 'tests',
  // A computer of GitHub needs five times longer for the largest pages, most in WebKit.
  timeout: process.env['CI'] ? 45_000 : 15_000,
  forbidOnly: Boolean(process.env['CI']),
  reporter: process.env['CI'] ? [['github'], ['list']] : 'list',
  // A page that hangs says its name early, and not only that the time is over.
  use: {
    baseURL: `http://localhost:${String(port)}`,
    navigationTimeout: 30_000,
    // Playwright hides all scroll bars. A person has them.
    launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: `pnpm --filter example-pipeline exec vite preview --port ${String(port)} --strictPort`,
      port,
      reuseExistingServer: false,
    },
    {
      command: `pnpm --dir site preview -port ${String(docsPort)}`,
      port: docsPort,
      reuseExistingServer: false,
    },
  ],
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
  ],
});
