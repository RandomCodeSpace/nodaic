import { createRequire } from 'node:module';
import { join } from 'node:path';

// An application with the built packages (`pnpm --filter "./packages/*" build`).
const root = join(import.meta.dirname, '..');
const chat = createRequire(join(root, 'packages/chat/package.json'));
const ui = (file) => join(root, 'packages/ui/dist', file);
export default {
  root: import.meta.dirname,
  base: './',
  logLevel: 'error',
  build: { outDir: join(import.meta.dirname, 'out'), emptyOutDir: true, minify: false },
  resolve: {
    alias: [
      { find: /^@nodaic\/ui\/([\w-]+)\.css$/, replacement: ui('$1.css') },
      { find: '@nodaic/chat/styles.css', replacement: join(root, 'packages/chat/dist/styles.css') },
      { find: /^@nodaic\/ui\/internal$/, replacement: ui('internal.js') },
      { find: /^@nodaic\/ui$/, replacement: ui('index.js') },
      { find: /^@nodaic\/chat$/, replacement: join(root, 'packages/chat/dist/index.js') },
      ...['react-dom/client', 'react/jsx-runtime', 'react-dom', 'react'].map((name) => ({
        find: new RegExp(`^${name}$`),
        replacement: chat.resolve(name),
      })),
    ],
  },
};
