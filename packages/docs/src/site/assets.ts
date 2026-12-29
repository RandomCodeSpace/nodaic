// Makes the files that the Go program has in it: `pnpm --dir packages/docs assets`.
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build, createServer, type InlineConfig } from 'vite';

const here = import.meta.dirname;
const cli = resolve(here, '../../../../cli/internal');
const files = join(cli, 'assets/files');
const common: InlineConfig = {
  root: resolve(here, '../..'),
  configFile: false,
  logLevel: 'warn',
  base: './',
};

for (const name of readdirSync(files)) if (name !== 'README') rmSync(join(files, name), { recursive: true });

// What the browser gets
await build({
  ...common,
  publicDir: false,
  build: {
    target: ['chrome111', 'safari16.4', 'firefox128'],
    outDir: join(files, 'site'),
    assetsDir: '.',
    assetsInlineLimit: 0,
    cssCodeSplit: false,
    modulePreload: false,
    rolldownOptions: {
      input: { client: join(here, 'client.ts'), boot: join(here, '../boot.ts') },
      output: { entryFileNames: '[name].js', chunkFileNames: '[name].js', assetFileNames: '[name][extname]' },
    },
  },
});

// What draws the diagrams in the program. Its engine knows the JavaScript of 2017.
await build({
  ...common,
  publicDir: false,
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    target: 'es2017',
    outDir: files,
    emptyOutDir: false,
    lib: {
      entry: join(here, 'mermaid.tsx'),
      formats: ['iife'],
      name: 'nodaic',
      fileName: () => 'mermaid.js',
    },
  },
});

// The page. The tests compare it with the file in the repository.
const server = await createServer({
  ...common,
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the file is beside this one
const { frame } = (await server.ssrLoadModule(join(here, 'frame.tsx'))) as { frame: () => string };
mkdirSync(join(cli, 'site'), { recursive: true });
writeFileSync(join(cli, 'site/frame.gohtml'), frame());
await server.close();
if (!existsSync(join(files, 'mermaid.js'))) throw new Error('The program for the diagrams is missing.');
