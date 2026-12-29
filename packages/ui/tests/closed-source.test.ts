import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bundle, transform } from 'lightningcss';
import { expect, test } from 'vitest';
import { closeCss, design } from '../../../scripts/closed-css.ts';

const packages = join(import.meta.dirname, '../..');

/** `paddingInlineStart` is `padding-inline-start` in CSS. */
const cssName = (name: string): string => name.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

test('no component sets its design with a script, because the closed CSS is stronger', () => {
  const files = globSync('{ui,chat,table,dates,graph}/src/**/*.{ts,tsx}', { cwd: packages });
  expect(files.length).toBeGreaterThan(100);
  const places = files.flatMap((file) =>
    [
      ...readFileSync(join(packages, file), 'utf8').matchAll(
        /\bstyle\??\.(?:setProperty\(\s*['"]([\w-]+)['"]|(\w+)\s*=[^=])/g,
      ),
    ]
      .map(([, property, field = '']) => property ?? cssName(field))
      .filter((name) => design.test(name))
      .map((name) => `${file}: ${name}`),
  );
  expect(places).toEqual([]);
});

test.each([
  'ui/src/styles/index.css',
  'table/src/styles.css',
  'dates/src/styles.css',
  'graph/src/styles.css',
])('the built CSS of %s keeps the order of the layers', (file) => {
  // The same steps as in `scripts/build-css.ts`. A layer has its place where its name comes first.
  const filename = join(packages, file);
  const css = closeCss(bundle({ filename }).code.toString(), filename);
  const built = transform({ filename, code: Buffer.from(css), minify: true }).code.toString();
  const names = [...built.matchAll(/@layer ([^{;]+)/g)].flatMap(([, list = '']) => list.split(','));
  expect([...new Set(names.map((name) => name.trim().replace('nodaic.', '')))]).toEqual([
    'base',
    'look',
    'text',
    'parts',
    'prose',
    'guard',
  ]);
});
