// The files for each component must give the same design as the complete file, in each order.
import type { ReactElement } from 'react';
import { afterEach, beforeEach, expect, inject, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import paper from '../src/looks/paper.css?inline';
import * as ui from '../src/index.ts';
import { inside, parts } from './parts.tsx';
import { componentsIn, design, fileOf, joinFiles } from './single-files.ts';

const files = inject('css');
const names = new Map<unknown, string>(Object.entries(ui).map(([name, value]) => [value, name]));

const join = (list: readonly string[]): string => joinFiles(list, files);

const sheet = document.createElement('style');
const look = document.createElement('style');
look.textContent = paper;

beforeEach(async () => {
  document.head.append(sheet, look);
  document.documentElement.dataset['ndScheme'] = 'light';
  // A spinner that blinks has two looks.
  document.documentElement.dataset['ndMotion'] = 'none';
  await page.viewport(1200, 900);
});

afterEach(() => {
  sheet.remove();
  look.remove();
  delete document.documentElement.dataset['ndMotion'];
});

/** Without what the application gives, and without what Base UI adds for the focus and for forms. Nobody sees that. */
const ours = [
  '',
  ' :not([data-own-content], [data-own-content] *, span:not([class]):empty, input:not([class]))',
]
  .map((inner) => `:is([class^="nd-"], [class*=" nd-"])${inner}`)
  .join(', ');

const examples: [string, ReactElement][] = [
  ...Object.entries(parts),
  ...Object.entries(inside).map(([name, [part, around]]): [string, ReactElement] => [name, around(part)]),
];

test.each(examples)('%s has the same design with only its files', async (_, part) => {
  const used = [...componentsIn(part, names)].map(fileOf);
  const all = Object.keys(files).filter((name) => name !== 'styles.css' && name !== 'page.css');
  sheet.textContent = files['styles.css'] ?? '';
  await render(part);
  const wanted = design();
  for (const list of [
    ['page.css', ...used],
    [...all.toReversed(), 'page.css'],
  ]) {
    sheet.textContent = join(list);
    const faults = design().flatMap(([name, values], index) => {
      const old = new Set(wanted[index]?.[1]);
      const other = values.filter((value) => !old.has(value));
      return other.length > 0 ? [`${name}: ${other.join('; ')}`] : [];
    });
    expect(faults.slice(0, 5).join('\n')).toBe('');
  }
});

test.each(examples)('%s has the same design without the styles for the page', async (_, part) => {
  const used = [...componentsIn(part, names)].map(fileOf);
  sheet.textContent = join(['page.css', 'card.css', ...used]);
  // A text of the application around a part of a sentence is different. So each part is in a component here.
  await render(<ui.Card>{part}</ui.Card>);
  const wanted = design(ours);
  sheet.textContent = join(['card.css', ...used]);
  const faults = design(ours).flatMap(([name, values], index) => {
    const old = new Set(wanted[index]?.[1]);
    const other = values.filter(
      (value) =>
        !old.has(value) && !/^(?:scrollbar-color|accent-color|(?:-webkit-)?text-size-adjust):/.test(value),
    );
    return other.length > 0 ? [`${name}: ${other.join('; ')}`] : [];
  });
  expect(faults.slice(0, 5).join('\n')).toBe('');
});
