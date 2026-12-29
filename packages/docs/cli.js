#!/usr/bin/env node
import { build, createServer, preview } from 'vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { headerPolicy as policy } from './src/policy.ts';
import { basePath } from './src/config.ts';

process.env.NODE_ENV = 'production';
const cmd = process.argv[2];
const dev = cmd === 'dev';
const root = process.cwd();
const src = resolve(import.meta.dirname, 'src');
const config = (await import(pathToFileURL(resolve(root, 'docs.config.ts')).href)).default;
const base = basePath(config) + '/';
const common = { root, configFile: false, appType: 'mpa', base };
const clients = new Set();

async function serve() {
  const server = await preview({
    ...common,
    appType: 'custom',
    preview: {
      port: Number(process.env.PORT ?? (dev ? 5173 : 4173)),
      strictPort: true,
      headers: { 'Content-Security-Policy': policy },
    },
    plugins: [
      {
        name: 'docs',
        configurePreviewServer({ middlewares }) {
          middlewares.use((request, response, next) => {
            response.setHeader('Content-Security-Policy', policy);
            if (base !== '/' && (request.url === '/' || request.url === base.slice(0, -1))) {
              response.writeHead(302, { Location: base });
              response.end();
              return;
            }
            if (!dev || request.url !== base + '_reload') {
              request.url = request.url?.replace(/\/(?=\?|$)/, '/index.html');
              next();
              return;
            }
            response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
            response.write(': waiting\n\n');
            clients.add(response);
            response.on('close', () => clients.delete(response));
          });
          return () =>
            middlewares.use((_request, response) => {
              response.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
              response.end(readFileSync(resolve(root, 'dist/404.html')));
            });
        },
      },
    ],
  });
  server.printUrls();
}

async function run() {
  if (cmd === 'preview') {
    await serve();
    return;
  }
  if (!['build', 'dev', 'check'].includes(cmd))
    throw new Error('Use nodaic-docs dev, build, check or preview.');
  const server = await createServer({
    ...common,
    server: { middlewareMode: true, hmr: false, watch: dev ? {} : null },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    async function compile(assets) {
      const { generate } = await server.ssrLoadModule(resolve(src, 'build.ts'));
      const write = await generate(
        root,
        config,
        async (file) => {
          const example = await server.ssrLoadModule(file);
          if (!example.default) throw new Error('Export the example as the default component.');
          return example.default;
        },
        dev,
      );
      if (cmd === 'check') return;
      if (assets)
        await build({
          ...common,
          build: {
            target: ['chrome111', 'safari16.4', 'firefox128'],
            assetsInlineLimit: 0,
            cssCodeSplit: false,
            modulePreload: false,
            rolldownOptions: {
              input: { client: resolve(src, 'client.ts'), boot: resolve(src, 'boot.ts') },
              output: { entryFileNames: 'assets/[name].js', assetFileNames: 'assets/[name][extname]' },
            },
          },
        });
      write();
    }
    await compile(true);
    if (dev) {
      await serve();
      let job = Promise.resolve();
      server.watcher.on('all', (event, file) => {
        if (!/\.(?:md|tsx|ts)$/.test(file) || file.startsWith(resolve(root, 'dist'))) return;
        job = job
          .then(() => compile(event !== 'change' || !file.endsWith('.md')))
          .then(() => {
            for (const response of clients) response.write('data: update\n\n');
            return;
          })
          .catch((error) => {
            process.stderr.write(String(error) + '\n');
          });
      });
    }
  } finally {
    if (!dev) await server.close();
  }
}
await run().catch((error) => {
  process.stderr.write(String(error) + '\n');
  process.exit(1);
});
