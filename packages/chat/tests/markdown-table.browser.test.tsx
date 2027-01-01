import './setup.ts';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Markdown, type MarkdownTableProps } from '../src/markdown.ts';
import { expectNoFaults, setLook } from './setup.ts';

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(900, 700);
});

const table = (heads: string, rows: readonly string[]): string =>
  [heads, heads.replaceAll(/[^|]+/g, ' - '), ...rows].map((row) => `| ${row} |`).join('\n');
const steps = (count: number): string =>
  table(
    'Step | Time | Result',
    Array.from(
      { length: count },
      (_, at) => `step ${String(at + 1)} | ${String((at * 7) % 50)} s | ${at % 3 === 1 ? 'failed' : 'pass'}`,
    ),
  );
const texts = (selector: string): (string | null)[] =>
  [...document.querySelectorAll(selector)].map(({ textContent }) => textContent);

const size = (): number[] => {
  const box = document.querySelector('.nd-prose-card')?.getBoundingClientRect();
  return box ? [box.top, box.width, box.height] : [];
};
const Own = ({ head, rows, align, growing }: MarkdownTableProps): ReactElement => (
  <p>{JSON.stringify([head.map(({ text }) => text), rows.length, rows[0]?.length, align, growing])}</p>
);

describe.each(['light', 'dark'] as const)('a table of data, %s', (scheme) => {
  test('shows its states and amounts with one more element for a state, and no button', async () => {
    setLook('paper', scheme);
    await render(<Markdown text={steps(3)} />);
    await expect.poll(() => document.querySelectorAll('[data-nd-state]').length).toBe(3);
    expect(document.querySelectorAll('[data-nd-share]')).toHaveLength(3);
    // The words are the ones of the text.
    expect(texts('td:last-child')).toEqual(['pass', 'failed', 'pass']);
    expect(document.querySelectorAll('.nd-prose button')).toHaveLength(0);
    // A head, three rows, their cells, and an icon for each state
    expect(document.querySelectorAll('table *')).toHaveLength(1 + 1 + 4 + 4 * 3 + 3);
    await expectNoFaults();
  });

  test('has a sort and a filter with more than 7 rows', async () => {
    setLook('paper', scheme);
    await render(<Markdown text={steps(8)} />);
    const time = page.getByRole('button', { name: 'Sort and filter: Time' });
    await userEvent.click(time);
    await userEvent.click(page.getByRole('menuitemradio', { name: 'Largest first' }));
    await expect.poll(() => texts('tr[data-row] > :nth-child(2)').slice(0, 2)).toEqual(['49 s', '42 s']);
    await expectNoFaults();
  });
});

test('a small table without such data stays the plain one', async () => {
  await render(<Markdown text={`${steps(3)}\n\n${table('A | B', ['a | `b`', 'c | d'])}`} />);
  await expect.poll(() => document.querySelectorAll('.nd-answer').length).toBe(1);
  expect(document.querySelectorAll('table')).toHaveLength(2);
});

test('the table of data has the place and the size of the plain one', async () => {
  for (const count of [3, 8, 30]) {
    const { rerender, unmount } = await render(<Markdown growing text={`Words\n\n${steps(count)}\n`} />);
    const before = size();
    expect(document.querySelector('.nd-answer')).toBeNull();
    await rerender(<Markdown text={`Words\n\n${steps(count)}\n`} />);
    await expect.poll(() => document.querySelector('.nd-answer')).not.toBeNull();
    expect(size()).toEqual(before);
    await unmount();
  }
});

test('the reader stays at the same row when the table is complete', async () => {
  const { rerender } = await render(<Markdown growing text={`${steps(60)}\n`} />);
  const box = document.querySelector('.nd-prose-table');
  await expect.poll(() => box?.hasAttribute('tabindex')).toBe(true);
  box?.scrollTo({ top: 400 });
  await rerender(<Markdown text={`${steps(60)}\n`} />);
  await expect.poll(() => document.querySelector('.nd-answer')).not.toBeNull();
  expect(document.querySelector('.nd-prose-table')?.scrollTop).toBe(400);
});

test('a long table shows 50 rows at a time, also before its code is there', async () => {
  await render(<Markdown text={steps(120)} />);
  expect(document.querySelectorAll('tbody tr')).toHaveLength(50);
  await userEvent.click(page.getByRole('button', { name: 'Next page' }));
  // The rows follow the press.
  await expect.poll(() => texts('tbody tr:first-child > :first-child')).toEqual(['step 51']);
});

test('a wide table scrolls alone', async () => {
  await page.viewport(390, 700);
  const wide = 'a word and more | '.repeat(9);
  await render(
    <Markdown
      text={table(
        `${wide}b`,
        Array.from({ length: 9 }, () => `${wide}b`),
      )}
    />,
  );
  await expect.poll(() => document.querySelector('.nd-answer')).not.toBeNull();
  const box = document.querySelector('.nd-prose-table');
  expect(box?.scrollWidth).toBeGreaterThan(box?.clientWidth ?? 0);
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
});

test('an application can draw its own table', async () => {
  await render(<Markdown text={'| **A** | B |\n| --- | ---: |\n| `a` |'} rules={{ table: Own }} />);
  expect(document.querySelector('p')?.textContent).toBe('[["A","B"],1,2,[null,"end"],false]');
});

test('a long path in a cell breaks after its folders on a phone, and a copy has the path', async () => {
  const path = 'packages/things/components/list-of-things.test.tsx';
  await page.viewport(358, 700);
  await render(<Markdown text={table('File | Words', [`${path} | new`, `\`${path}\` | old`])} />);
  const box = document.querySelector('.nd-prose-table');
  expect(box?.scrollWidth).toBeLessThanOrEqual(box?.clientWidth ?? 0);
  const [plain, code] = [...document.querySelectorAll('tbody td:first-child')];
  expect(plain?.getBoundingClientRect().height).toBeGreaterThan(40);
  for (const cell of [plain, code]) {
    document.getSelection()?.selectAllChildren(cell ?? document.body);
    expect(document.getSelection()?.toString().trim()).toBe(path);
  }
  // With room, it is one line.
  await page.viewport(900, 700);
  expect(plain?.getBoundingClientRect().height).toBeLessThan(40);
});
