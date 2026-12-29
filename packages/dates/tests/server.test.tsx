import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Calendar, DatePicker, DateRangePicker, TimeInput } from '../src/index.ts';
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

test('the server does not format an invalid day or range', () => {
  const invalid = 'not a date';
  const html = renderToString(
    <>
      {/* @ts-expect-error JavaScript can give any string. */}
      <Calendar today="2026-12-29" value={invalid} min={invalid} max="2026-02-30" />
      {/* @ts-expect-error JavaScript can give any string. */}
      <DatePicker aria-label="Day" value={invalid} />
      <DateRangePicker label="Days" defaultValue={{ start: '2026-02-30', end: '2026-03-05' }} />
      {/* @ts-expect-error JavaScript can give any string. */}
      <TimeInput aria-label="Time" value="25:15" />
    </>,
  );
  expect(html).toContain('December 2026');
  expect(html).not.toMatch(/Invalid Date|not a date|25:15|value="[^"]+"/);
});
