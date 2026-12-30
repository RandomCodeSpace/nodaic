import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, test } from 'vitest';
import { DataTable } from '../src/index.ts';
import { answers } from './answer-examples.tsx';
import { base, many, parts } from './examples.tsx';

test.each(Object.entries({ ...parts, ...answers }))(
  '%s: the server HTML obeys a strict content policy',
  (_, part) => {
    const html = renderToString(<StrictMode>{part}</StrictMode>);
    expect(html).not.toMatch(/\sstyle=/);
    expect(html).not.toMatch(/<(style|script)\b/);
    expect(html).not.toMatch(/\son[a-z]+=/);
  },
);

test('the server gives the first rows of a long list, in the order of the sort', () => {
  const html = renderToString(
    <DataTable {...base} rows={many(1000)} defaultSort={[{ key: 'name', direction: 'descending' }]} />,
  );
  expect(html.match(/<th scope="row"/g)).toHaveLength(30);
  expect(html).toContain('Person 999');
  expect(html).not.toContain('Person 9<');
  expect(html).toContain('aria-rowcount="1001"');
});
