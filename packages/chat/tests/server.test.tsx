import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { StrictMode, type ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, test } from 'vitest';
import { safeHref } from '../../ui/src/components/safe-href.ts';
import * as chat from '../src/index.ts';
import { parts } from './parts.tsx';

const now = new Date(2026, 2, 12, 15);
const ago = (days: number): Date => new Date(2026, 2, 12 - days, 23, 30);

const size = (bytes: number): string =>
  /nd-file-card-detail nd"><span class="nd-part nd">([^<]*)/.exec(
    renderToString(<chat.FileCard name="a" size={bytes} />),
  )?.[1] ?? '';

const read = (folder: string): string =>
  readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.css'))
    .map((file) => readFileSync(join(folder, file), 'utf8'))
    .join('\n');

test('each component has an example', () => {
  const components = Object.keys(chat).filter((name) => /^[A-Z]/.test(name) && name !== 'ChatTranslation');
  expect(components.filter((name) => !(name in parts))).toEqual([]);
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

test.each([
  'javascript:alert(1)',
  'JavaScript:alert(1)',
  ' javascript:alert(1)',
  'java\tscript:alert(1)',
  'java\nscript:alert(1)',
  '\u0001javascript:alert(1)',
  'data:text/html,<script>alert(1)</script>',
  'vbscript:msgbox(1)',
  'blob:https://example.com/1',
  'file:///etc/hosts',
])('an address that can run code is refused: %j', (href) => {
  expect(safeHref(href)).toBeUndefined();
});

test.each([
  'https://example.com/a',
  'http://example.com',
  'mailto:ada@example.com',
  '/files/a.pdf',
  '#source-2',
  '?page=2',
  'runs/1482',
  '//example.com/a',
])('a normal address stays: %s', (href) => {
  expect(safeHref(href)).toBe(href);
});

test('a source and a file with an address that can run code have no link', () => {
  const html = renderToString(
    <>
      <chat.Sources sources={[{ title: 'Bad', href: 'javascript:alert(1)' }]} />
      <chat.SourceMark number={1} href="javascript:alert(1)" />
      <chat.FileCard name="bad.txt" href="java script:alert(1)" />
    </>,
  );
  expect(html).not.toMatch(/href=/);
  expect(html).not.toMatch(/script:/i);
});

test('a file can open in a new tab, and a screen reader says it', () => {
  const html = renderToString(<chat.FileCard name="a.txt" href="/a.txt" target="_blank" />);
  expect(html).toMatch(/target="_blank"/);
  expect(html).toMatch(/rel="noopener noreferrer"/);
  expect(html).toContain('(opens in a new tab)');
  const here = renderToString(<chat.FileCard name="a.txt" href="/a.txt" />);
  expect(here).not.toMatch(/target=|new tab/);
  expect(here).toMatch(/rel="noreferrer"/);
});

test('a message that grows is busy, and it is not a live region', () => {
  const html = renderToString(
    <chat.Message from="assistant" state="growing">
      One word
    </chat.Message>,
  );
  expect(html).toMatch(/aria-busy="true"/);
  expect(html).not.toMatch(/aria-live|role="(status|alert|log)"/);
});

test('the size of a file has one form', () => {
  expect([0, 999, 1000, 4_812_330, 12_000_000_000].map(size)).toEqual([
    '0 B',
    '999 B',
    '1.0 kB',
    '4.8 MB',
    '12 GB',
  ]);
});

test('conversations go in groups by date', () => {
  expect([0, 1, 2, 6, 7, 29, 30, 400].map((days) => chat.dateGroup(ago(days), now))).toEqual([
    'Today',
    'Yesterday',
    'Last 7 days',
    'Last 7 days',
    'Last 30 days',
    'Last 30 days',
    'Older',
    'Older',
  ]);
});

test('each variable that a component reads has a value', () => {
  const own = read(join(import.meta.dirname, '../src'));
  const all = own + read(join(import.meta.dirname, '../../ui/src'));
  const known = new Set([...all.matchAll(/(--nd-[\w-]+):/g)].map(([, name]) => name));
  const used = new Set([...own.matchAll(/var\((--nd-[\w-]+)\)/g)].map(([, name]) => name));
  expect([...used].filter((name) => !known.has(name))).toEqual([]);
});

test('the styles name no look and no color', () => {
  const folder = join(import.meta.dirname, '../src/components');
  const css = readdirSync(folder)
    .filter((file) => file.endsWith('.css'))
    .map((file) => readFileSync(join(folder, file), 'utf8'))
    .join('\n');
  expect(css).not.toMatch(/data-nd-look|#[\da-f]{3,8}\b|rgb\(|hsl\(|gradient/i);
});
