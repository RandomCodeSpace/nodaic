import { defineConfig } from 'vite';
import { closed } from '../scripts/closed-css.ts';
export default defineConfig({
  root: import.meta.dirname,
  css: { postcss: { plugins: [closed] } },
  server: { port: 4391, strictPort: true, host: '127.0.0.1' },
  build: { outDir: 'dist', minify: true },
  preview: { port: 4392, strictPort: true, host: '127.0.0.1' },
});
