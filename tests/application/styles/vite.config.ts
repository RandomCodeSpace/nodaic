import { nodaicStyles } from '@nodaic/ui/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  root: import.meta.dirname,
  plugins: [nodaicStyles()],
  build: { cssMinify: false },
});
