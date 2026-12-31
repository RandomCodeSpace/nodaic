import { extname, join } from 'node:path';
import { expect } from '@playwright/test';
import { build, type Rolldown } from 'vite';
import { nodaicStyles, readAhead, type ReadAheadOptions } from '../packages/ui/src/vite.ts';
import { test } from './quiet.ts';

// A small application with two parts that it reads ahead and one that it does not. A circle between two files shows no fault in
// the build, so the test starts each part from the built files.

const packages = join(import.meta.dirname, '../packages');
const root = join(packages, 'chat/tests/read-ahead');
const address = 'http://application.test/';
const types: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
};

/** The built packages, as an application gets them from npm. */
const aliasesOf = (name: string): { find: RegExp; replacement: string }[] => [
  { find: new RegExp(`^@nodaic/${name}$`), replacement: join(packages, name, 'dist/index.js') },
  { find: new RegExp(`^@nodaic/${name}/internal$`), replacement: join(packages, name, 'dist/internal.js') },
];

let files: Map<string, Rolldown.OutputChunk | Rolldown.OutputAsset>;

const buildWith = (options?: ReadAheadOptions): ReturnType<typeof build> =>
  build({
    root,
    configFile: false,
    logLevel: 'silent',
    plugins: [nodaicStyles()],
    resolve: { alias: [...aliasesOf('ui'), ...aliasesOf('chat')] },
    build: {
      write: false,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: readAhead(['src/settings.tsx', 'src/usage.tsx'], { root, ...options }),
          },
        },
      },
    },
  });

test.beforeAll(async () => {
  const result = await buildWith();
  if (!('output' in result)) throw new Error('No result');
  files = new Map(result.output.map((file) => [file.fileName, file]));
});

const textOf = (file: Rolldown.OutputChunk | Rolldown.OutputAsset): string =>
  file.type === 'chunk' ? file.code : String(file.source);
const named = (start: string, end: string): string[] =>
  [...files.keys()].filter((name) => name.startsWith(`assets/${start}-`) && name.endsWith(end));
const all = (start: string, end: string): string =>
  named(start, end)
    .map((name) => files.get(name))
    .map((file) => (file ? textOf(file) : ''))
    .join('');

test('all styles of the parts are one file, and the code of each part is one file', () => {
  expect(named('read-ahead', '.css')).toHaveLength(1);
  expect(named('settings', '.js')).toHaveLength(1);
  expect(named('usage', '.js')).toHaveLength(1);
  expect([...named('settings', '.css'), ...named('usage', '.css'), ...named('read-ahead', '.js')]).toEqual(
    [],
  );

  const styles = all('read-ahead', '.css');
  for (const part of ['.nd-tabs', '.nd-progress', '.nd-composer']) expect(styles).toContain(part);
  // The first page has these already.
  for (const own of ['.nd-button[data-size=tiny]', '.nd-tag{']) {
    expect(all('index', '.css')).toContain(own);
    expect(styles).not.toContain(own);
  }
});

test('what only a different part uses is not in these files', () => {
  expect(all('files', '.js')).toContain('nd-code-view');
  for (const name of ['settings', 'usage', 'index']) expect(all(name, '.js')).not.toContain('nd-code-view');
  // Nobody uses these. They come in if a name is looked up in the wrong index.
  for (const part of ['nd-carousel', 'nd-tree', 'nd-calendar', 'nd-diff-view'])
    expect(all('settings', '.js') + all('usage', '.js') + all('read-ahead', '.css')).not.toContain(part);
  expect(all('read-ahead', '.css')).not.toContain('.nd-code-view{');
});

test('no file needs a file that needs it', () => {
  const chunks = [...files.values()].filter((file) => file.type === 'chunk');
  const needs = (name: string, seen = new Set<string>()): Set<string> => {
    const file = files.get(name);
    for (const next of file?.type === 'chunk' ? file.imports : [])
      if (!seen.has(next)) {
        seen.add(next);
        needs(next, seen);
      }
    return seen;
  };
  for (const { fileName } of chunks) expect([...needs(fileName)], fileName).not.toContain(fileName);
});

test('the build stops with the names of the files if two of them need each other', async () => {
  // One module that the parts use goes away from them, and it uses a module of the parts itself.
  await expect(buildWith({ not: /components.tooltip\.js/ })).rejects.toThrow(
    /readAhead: these files need each other.*assets\/(?:settings|usage)-[\w-]+\.js -> assets\/.*\.js -> assets/s,
  );
});

for (const order of [
  ['Settings', 'Usage', 'Files'],
  ['Files', 'Usage', 'Settings'],
])
  test(`each part starts from the built files, in the order ${order.join(', ')}`, async ({ page }) => {
    const loaded: string[] = [];
    await page.route(`${address}**`, (route) => {
      const name = new URL(route.request().url()).pathname.slice(1) || 'index.html';
      const file = files.get(name);
      loaded.push(name);
      return file
        ? route.fulfill({
            // A font is no text.
            body: file.type === 'chunk' ? file.code : Buffer.from(file.source),
            contentType: types[extname(name)] ?? 'text/plain',
          })
        : route.fulfill({ status: 404 });
    });
    await page.goto(address);
    await expect(page.getByText('First')).toBeVisible();
    expect(loaded.filter((name) => /\/(?:read|settings|usage|files)-/.test(name))).toEqual([]);
    for (const part of order) {
      await page.getByRole('button', { name: `Load ${part}` }).click();
      await expect(page.getByRole('region', { name: part })).toBeVisible();
    }
    // The styles came with the code.
    const field = page.getByRole('textbox', { name: 'Question' });
    await expect(field).toBeVisible();
    await expect(page.locator('.nd-composer')).not.toHaveCSS('border-radius', '0px');
    await expect(page.locator('.nd-code-view')).toHaveCSS('display', /flex|grid|block/);
    expect(new Set(loaded).size).toBe(loaded.length);
  });
