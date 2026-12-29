import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { StrictMode, type ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, test } from 'vitest';
import * as ui from '../src/index.ts';
import { inside, parts } from './parts.tsx';

test('each component has an example', () => {
  const components = Object.keys(ui).filter((name) => /^[A-Z]/.test(name) && !name.endsWith('Icon'));
  const examples = new Set([...Object.keys(parts), ...Object.keys(inside)]);
  expect(components.filter((name) => !examples.has(name))).toEqual([]);
});

test('a busy button cannot send a form before the page starts', () => {
  expect(renderToString(<ui.Button busy type="submit" />)).toMatch(/\sdisabled=""/);
});

test.each(Object.entries(parts))(
  '%s: the server HTML obeys a strict content policy',
  (_, part: ReactElement) => {
    const html = renderToString(<StrictMode>{part}</StrictMode>);
    expect(html).not.toMatch(/\sstyle=/);
    expect(html).not.toMatch(/<(style|script)\b/);
    expect(html).not.toMatch(/\son[a-z]+=/);
  },
);

test('a component takes its own texts from the words, so that they can be translated', () => {
  const folder = join(import.meta.dirname, '../src/components');
  const fixed = readdirSync(folder)
    .filter((file) => file.endsWith('.tsx') && file !== 'words.tsx')
    .flatMap((file) =>
      [
        ...readFileSync(join(folder, file), 'utf8').matchAll(
          /(?:aria-label|title|placeholder)="[A-Z][^"]*"|>\s*[A-Z][a-z]+[^<>{}]*<\//g,
        ),
      ].map(([text]) => `${file}: ${text}`),
    );
  expect(fixed).toEqual([]);
});
