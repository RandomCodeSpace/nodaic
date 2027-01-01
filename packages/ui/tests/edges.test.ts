import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'postcss';
import { expect, test } from 'vitest';

const packages = join(import.meta.dirname, '../..');

/** The soft shadows of a value that are not dark: a blur that is not 0, in a color that is not black. */
function lights(value: string): string[] {
  const shadows: string[] = [];
  let depth = 0;
  let from = 0;
  for (const { 0: letter, index: at } of `${value},`.matchAll(/[(),]/g)) {
    if (letter === '(') depth += 1;
    else if (letter === ')') depth -= 1;
    else if (letter === ',' && depth === 0) {
      shadows.push(value.slice(from, at).replaceAll(/\s+/g, ' ').trim());
      from = at + 1;
    }
  }
  const length = String.raw`-?[\d.]+(?:px|rem|em)?`;
  const soft = new RegExp(`^(?:inset )?${length} ${length} (?!0(?:px|rem)? )${length} (?:${length} )?(.+)$`);
  const dark = /^(?:#000000[\da-f]{2}|light-dark\(#000000[\da-f]{2}, #000000[\da-f]{2}\))$/;
  return shadows.filter((shadow) => {
    const color = soft.exec(shadow)?.[1];
    return color !== undefined && !dark.test(color);
  });
}

test('it finds a light around a part', () => {
  expect(lights('0 0 0 1px light-dark(#342c1e0d, #f2eee50d), 0 0 0.5rem 0.1875rem var(--nd-raised)')).toEqual(
    ['0 0 0.5rem 0.1875rem var(--nd-raised)'],
  );
  expect(lights('0 0 0 1px var(--nd-line), 0 8px 20px -8px #0000004d, var(--nd-edge-float)')).toEqual([]);
});

// It makes the words of the page behind the edge pale.
test('no part has light around it: a soft shadow is dark', () => {
  const found: string[] = [];
  for (const file of globSync('*/src/**/*.css', { cwd: packages }))
    parse(readFileSync(join(packages, file), 'utf8')).walkDecls((line) => {
      if (line.prop === 'box-shadow' || /^--nd-.*(?:edge|shadow)/.test(line.prop))
        for (const light of lights(line.value)) found.push(`${file}: ${line.prop}: ${light}`);
    });
  expect(found).toEqual([]);
});
