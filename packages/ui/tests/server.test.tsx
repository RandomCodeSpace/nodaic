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
