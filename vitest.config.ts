import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';
import { budgetCommands } from './bench/budget-file.ts';
import { closed } from './scripts/closed-css.ts';

// `REACT=18 pnpm test` runs the same tests with React 18.
const old = process.env['REACT'] === '18';
const alias = old
  ? [
      { find: /^react(?=\/|$)/, replacement: 'react-18' },
      { find: /^react-dom(?=\/|$)/, replacement: 'react-dom-18' },
    ]
  : [];

export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: 'node',
          setupFiles: old ? ['packages/ui/tests/react-18.ts'] : [],
          // Node loads a package without Vite, and then the names above do nothing.
          server: old ? { deps: { inline: true } } : {},
          include: ['packages/*/tests/**/*.test.{ts,tsx}'],
          exclude: ['**/*.browser.test.tsx', '**/node_modules/**'],
          environment: 'node',
        },
      },
      {
        resolve: { alias },
        // The tests use the CSS as the build makes it.
        css: { postcss: { plugins: [closed] } },
        // Finds all packages before the first test. A new one in the middle of a run loads React again.
        optimizeDeps: {
          entries: ['packages/*/tests/**/*.browser.test.tsx'],
          include: ['react/jsx-dev-runtime', 'react-dom/client'],
        },
        test: {
          name: 'browser',
          globalSetup: ['packages/ui/tests/values.setup.ts'],
          setupFiles: ['packages/ui/tests/focus.ts'],
          // The computers of CI are slow, and axe runs more than one time in some tests.
          testTimeout: process.env['CI'] ? 20_000 : 5000,
          expect: { poll: { timeout: process.env['CI'] ? 5000 : 1000 } },
          include: ['packages/*/tests/**/*.browser.test.tsx'],
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            commands: budgetCommands,
            // Pictures for the eye have two pixels for each one of the page.
            provider: playwright({
              // Playwright hides all scroll bars. A person has them.
              launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] },
              ...(process.env['VITE_SHOTS'] ? { contextOptions: { deviceScaleFactor: 2 } } : {}),
            }),
            instances: [{ browser: 'chromium' }, { browser: 'firefox' }, { browser: 'webkit' }],
          },
        },
      },
    ],
  },
});
