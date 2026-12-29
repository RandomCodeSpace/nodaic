import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  build: { target: 'es2024', modulePreload: { polyfill: false }, rolldownOptions: { input: ['own.html', 'rf.html', 'rfw.html'] } },
});
