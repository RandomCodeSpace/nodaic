import { defineConfig, devices } from '@playwright/test';

const port = 4180;

export default defineConfig({
  testDir: 'tests',
  timeout: 15_000,
  forbidOnly: Boolean(process.env['CI']),
  reporter: process.env['CI'] ? [['github'], ['list']] : 'list',
  use: { baseURL: `http://localhost:${String(port)}`, trace: 'retain-on-failure' },
  webServer: [
    {
      command: `pnpm --filter example-pipeline exec vite preview --port ${String(port)} --strictPort`,
      port,
      reuseExistingServer: false,
    },
    { command: 'pnpm --dir site preview', env: { PORT: '4181' }, port: 4181, reuseExistingServer: false },
  ],
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
  ],
});
