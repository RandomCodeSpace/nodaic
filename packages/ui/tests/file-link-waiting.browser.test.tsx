import type { ReactElement, ReactNode } from 'react';
import { afterEach, beforeEach, expect, onTestFinished, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { FileLink, Prose, ProseTable } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

// A name that nobody checked yet becomes a link a moment later. In an answer with 20 names, no word may move then.

beforeEach(() => setLook('paper', 'light'));
afterEach(() => page.viewport(1000, 700));

const nothing = (): void => undefined;

const names = [
  { path: 'spec.md' },
  { path: 'w2-l6-budget/a.txt' },
  { path: 'src/total.ts', lines: '24-30', note: 'new' },
  { path: 'src/components/invoices/monthly-credit-note-report.test.tsx', lines: '7' },
  { path: 'a.md', label: 'the report of the last month about credit notes', lines: '7' },
];

const inSentence = (name: ReactNode): ReactElement => (
  <Prose>
    <p>
      The first words before it, then ({name}). And <span data-mark="">the words behind it</span> go on for a
      line.
    </p>
  </Prose>
);
const inTable = (name: ReactNode): ReactElement => (
  <Prose>
    <ProseTable>
      <tbody>
        <tr>
          <td>{name}, and more</td>
          <td data-mark="">It has a word that is new in this step</td>
        </tr>
      </tbody>
    </ProseTable>
    <p data-mark="">After it</p>
  </Prose>
);

/** All boxes of the name and of the words around it. */
const boxes = (): string =>
  [...document.querySelectorAll('.nd-file-link, [data-mark]')]
    .flatMap((part) => Array.from(part.getClientRects()))
    .map(({ x, y, width, height }) => [x, y, width, height].map((value) => value.toFixed(1)).join(' '))
    .join(' | ');

const cases = names.flatMap((name) => {
  const text = `${name.label ?? name.path} ${name.lines ?? ''}`;
  return [
    [`a link in a sentence: ${text}`, inSentence, name, true],
    [`a button in a sentence: ${text}`, inSentence, name, false],
    [`a link in a table: ${text}`, inTable, name, true],
    [`a button in a table: ${text}`, inTable, name, false],
  ] as const;
});

test.each(cases)('nothing moves when a name becomes %s', async (_, around, name, isLink) => {
  const before = isLink ? <FileLink {...name} href="#a" waiting /> : <FileLink {...name} waiting />;
  const after = isLink ? <FileLink {...name} href="#a" /> : <FileLink {...name} onClick={nothing} />;
  const screen = await render(around(before));
  for (let width = 240; width < 640; width += 37) {
    await page.viewport(width, 700);
    await screen.rerender(around(before));
    const first = boxes();
    await screen.rerender(around(after));
    expect(boxes(), `${String(width)} px`).toBe(first);
  }
});

const color = (selector: string, name: 'color' | 'backgroundColor'): string => {
  const part = document.querySelector(selector);
  return part ? getComputedStyle(part)[name] : '';
};

test('it has the ground of the link, the color of the text and nothing to press', async () => {
  // The pointer can still be where a different test left it, and a link below it has a different ground.
  document.documentElement.style.pointerEvents = 'none';
  onTestFinished(() => {
    document.documentElement.style.pointerEvents = '';
  });
  const wrong: object = { onClick: nothing };
  const screen = await render(
    <p>
      <FileLink path="src/total.ts" waiting {...wrong} />
    </p>,
  );
  const ground = color('.nd-file-link-short', 'backgroundColor');
  expect(document.querySelector('.nd-file-link')?.matches('span:not([tabindex], [role], [aria-busy])')).toBe(
    true,
  );
  expect(color('.nd-file-link', 'color')).toBe(color('p', 'color'));
  expect(document.querySelector('p')?.textContent).toBe('src/total.ts');
  await expectNoFaults();
  await screen.rerender(
    <p>
      <FileLink path="src/total.ts" onClick={nothing} />
    </p>,
  );
  expect(color('.nd-file-link-short', 'backgroundColor')).toBe(ground);
  expect(color('.nd-file-link', 'color')).not.toBe(color('p', 'color'));
});
