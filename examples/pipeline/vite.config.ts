import { join } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The strictest policy that a page can have. The browser tests fail on each violation.
const contentPolicy = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self'",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  "require-trusted-types-for 'script'",
].join('; ');

const packages = join(import.meta.dirname, '../../packages');

export default defineConfig(({ command, isSsrBuild }) => ({
  resolve: {
    // The built page uses the files that npm gets, not the source.
    alias:
      command === 'build'
        ? [
            { find: /^@nodaic\/([a-z]+)$/, replacement: `${packages}/$1/dist/index.js` },
            { find: /^@nodaic\/([a-z]+)\/(.+)$/, replacement: `${packages}/$1/dist/$2` },
          ]
        : [],
  },
  plugins: [react()],
  build: {
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    ...(isSsrBuild
      ? {}
      : {
          rolldownOptions: {
            input: ['index.html', 'runs.html'].map((file) => join(import.meta.dirname, file)),
          },
        }),
  },
  preview: { headers: { 'Content-Security-Policy': contentPolicy } },
}));
