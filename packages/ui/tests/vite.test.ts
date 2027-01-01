import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { describe, expect, test } from 'vitest';
import { styleFilesModule } from '../../../scripts/css-parts.ts';
import { nodaicStyles, readAhead } from '../src/vite.ts';

// Vite takes it.
nodaicStyles() satisfies Plugin;
const { transform, generateBundle } = nodaicStyles();
const folder = '/app/node_modules/@nodaic';

// It reads all sources, and a computer with other work needs more than the usual time.
test('the list of the style files is the one of the sources', { timeout: 30_000 }, () => {
  // `pnpm --dir packages/ui css-table` writes it.
  expect(readFileSync(join(import.meta.dirname, '../src/style-files.ts'), 'utf8')).toBe(styleFilesModule());
});

test('the server for the development gets the packages in the old form ready', () => {
  // `scripts/check-package.ts` starts this server with the packed files and pnpm, and looks at each module.
  const { exclude, include } = nodaicStyles().config().optimizeDeps;
  expect(exclude).toEqual(['@nodaic/ui', '@nodaic/chat']);
  expect(include).toContain('react');
  expect(include).toContain('@nodaic/ui > @base-ui/react > use-sync-external-store/shim');
  // The libraries of `@nodaic/chat/markdown`, for an application that has the package
  const site = join(import.meta.dirname, '../../../site');
  expect(nodaicStyles().config({ root: site }).optimizeDeps.include).toContain(
    '@nodaic/chat > highlight.js/lib/common',
  );
});

test('a component brings its styles, and the ones that they need', () => {
  const { code = '' } =
    transform('export const Tooltip = 1;', `${folder}/ui/dist/components/tooltip.js`) ?? {};
  const files = [...code.matchAll(/import '([^']+)';/g)].map(([, file]) => file);
  expect(files).toContain('../css/tooltip.css');
  expect(files).toContain('../css/base.css');
  expect(files).toContain('../css/popup.css');
  expect(new Set(files).size).toBe(files.length);
  // The code stays in its line.
  expect(code.split('\n')).toHaveLength(1);
});

test('a part of the chat brings the styles of both packages', () => {
  const { code = '' } = transform('', `${folder}/chat/dist/components/step.js?v=1`) ?? {};
  expect(code).toContain("import '../css/step.css';");
  expect(code).toContain("import '@nodaic/ui/css/dot.css';");
});

test('a style file does not bring the others again', () => {
  const css =
    "@layer nodaic.base;\n@import './base.css';\n@import '@nodaic/ui/css/tone.css';\n.nd-a{color:red}";
  expect(transform(css, `${folder}/chat/dist/css/step.css`)?.code).toBe(
    '@layer nodaic.base;\n.nd-a{color:red}',
  );
});

test.each([
  '/app/src/components/button.js',
  '/app/node_modules/other/ui/dist/components/button.js',
  `${folder}/ui/dist/components/cx.js`,
  `${folder}/table/dist/components/button.js`,
])('it leaves %s as it is', (id) => {
  expect(transform('export const a = 1;', id)).toBeUndefined();
});

const file = (moduleIds: string[], ...imports: string[]) => ({
  type: 'chunk' as const,
  moduleIds,
  imports,
});
const stop = (bundle: Parameters<typeof generateBundle>[1]): string | undefined => {
  let said: string | undefined;
  const error = (message: string): never => {
    said = message;
    throw new Error(message);
  };
  try {
    generateBundle.call({ error }, {}, bundle);
  } catch {
    return said;
  }
  return said;
};

describe('files that need each other', () => {
  const [, late] = readAhead(['src/late.ts'], { root: '/app' });
  // As in a build: `readAhead` takes this module.
  late?.name('/app/src/late.ts', {
    getModuleInfo: (id) =>
      id === '/app/src/late.ts'
        ? { code: 'a()', importedIds: [], importers: [], dynamicImporters: [], isEntry: false }
        : null,
  });
  test.each([
    [
      'two files',
      { 'late.js': file(['/app/src/late.ts'], 'b.js'), 'b.js': file([], 'late.js') },
      'late.js -> b.js -> late.js',
    ],
    [
      'a longer way',
      {
        'late.js': file(['/app/src/late.ts'], 'a.js', 'b.js'),
        'a.js': file([]),
        'b.js': file([], 'c.js'),
        'c.js': file([], 'late.js'),
      },
      'late.js -> b.js -> c.js -> late.js',
    ],
  ])('stop the build with their names: %s', (_, bundle, way) => {
    expect(stop(bundle)).toContain(`would not start: ${way}. `);
  });

  test.each([
    [
      'no circle',
      {
        'late.js': file(['/app/src/late.ts'], 'a.js'),
        'a.js': file([]),
        'a.css': { type: 'asset' as const },
      },
    ],
    [
      'a circle of other files, which can be right',
      { 'late.js': file(['/app/src/late.ts'], 'a.js'), 'a.js': file([], 'b.js'), 'b.js': file([], 'a.js') },
    ],
  ])('do not stop it: %s', (_, bundle) => {
    expect(stop(bundle)).toBeUndefined();
  });
});
