import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import * as icons from '../src/components/icons.tsx';

const read = (file: string): Buffer => readFileSync(join(import.meta.dirname, '..', file));

test('the fonts and the exports agree with the drawings', () => {
  const source = read('scripts/icons.txt').toString().replaceAll('\r\n', '\n');
  const hash = createHash('sha256').update(source);
  for (const font of ['icons', 'icons-thin'].map((name) => read(`src/styles/${name}.woff2`))) {
    // A smaller font becomes a data URL, which a strict content policy blocks.
    expect(font.length).toBeGreaterThan(4096);
    hash.update(font);
  }
  expect(read('src/components/icons.tsx').toString()).toContain(`// Source and fonts: ${hash.digest('hex')}`);
  const names = new Map(Object.entries(icons));
  for (const [, code = '', name = ''] of source.matchAll(/^([\da-f]{4}) (\w+) /gm)) {
    const Icon = names.get(`${name}Icon`);
    if (!Icon) throw new Error(name);
    const glyph = String.fromCodePoint(Number.parseInt(code, 16));
    expect(renderToStaticMarkup(<Icon />)).toBe(
      `<span class="nd-icon nd" aria-hidden="true" data-icon="${glyph}"></span>`,
    );
    names.delete(`${name}Icon`);
  }
  expect(names.size).toBe(0);
});
