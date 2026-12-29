import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { design } from '../../../scripts/closed-css.ts';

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
