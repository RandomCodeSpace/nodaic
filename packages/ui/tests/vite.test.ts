import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { expect, test } from 'vitest';
import { styleFilesModule } from '../../../scripts/css-parts.ts';
import { nodaicStyles } from '../src/vite.ts';

// Vite takes it.
nodaicStyles() satisfies Plugin;
const { transform } = nodaicStyles();
const folder = '/app/node_modules/@nodaic';

test('the list of the style files is the one of the sources', () => {
  // `pnpm --dir packages/ui css-table` writes it.
  expect(readFileSync(join(import.meta.dirname, '../src/style-files.ts'), 'utf8')).toBe(styleFilesModule());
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
  expect(code).toContain("import '@nodaic/ui/css/spinner.css';");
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
