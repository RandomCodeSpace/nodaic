import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Calendar } from '../src/index.ts';
import { parts } from './examples.tsx';

test.each(Object.entries(parts))('%s: the server HTML obeys a strict content policy', (_, part) => {
  const html = renderToString(<StrictMode>{part}</StrictMode>);
  expect(html).not.toMatch(/\sstyle=/);
  expect(html).not.toMatch(/<(style|script)\b/);
  expect(html).not.toMatch(/\son[a-z]+=/);
});

test('the server does not guess the day of today', () => {
  expect(renderToString(<Calendar />)).not.toContain('<table');
  expect(renderToString(<Calendar defaultValue="2026-12-16" />)).not.toContain('data-today');
});
