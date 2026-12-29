// The files for each component must give the same design as the complete file, in each order.
import { isValidElement, type ReactElement } from 'react';
import { afterEach, beforeEach, expect, inject, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import paper from '../src/looks/paper.css?inline';
import * as ui from '../src/index.ts';
import { inside, parts } from './parts.tsx';

const files = inject('css');
const names = new Map<unknown, string>(Object.entries(ui).map(([name, value]) => [value, name]));

/** The components in an example. An application loads the file of each component that it uses. */
function componentsIn(value: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(value)) for (const each of value) componentsIn(each, found);
  else if (isValidElement<Record<string, unknown>>(value)) {
    const name = names.get(value.type);
    if (name !== undefined && name !== 'Translation') found.add(name);
    componentsIn(Object.values(value.props), found);
  } else if (typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype)
    componentsIn(Object.values(value), found);
  return found;
}

const fileOf = (name: string): string =>
  name.endsWith('Icon') ? 'icons.css' : `${name.replaceAll(/(?<=[a-z])(?=[A-Z])/g, '-').toLowerCase()}.css`;

/** What a build tool makes of the list. Each file is there one time. */
function join(list: readonly string[]): string {
  const seen = new Set<string>();
  const add = (file: string): string => {
    if (seen.has(file)) return '';
    seen.add(file);
    const css = files[file];
    if (css === undefined) throw new Error(`No file ${file}`);
    return css.replaceAll(/@import '\.\/([^']+)';/g, (_, name: string) => add(name));
  };
  // The order of the layers comes first in each file, and nothing is before it.
  return list.map(add).join('\n');
}

const sheet = document.createElement('style');
const look = document.createElement('style');
look.textContent = paper;

beforeEach(async () => {
  document.head.append(sheet, look);
  document.documentElement.dataset['ndScheme'] = 'light';
  document.documentElement.dataset['ndMotion'] = 'less';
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

const settle = (): void => document.getAnimations().forEach((animation) => animation.cancel());

/** Each element with all its values. */
function design(selector = '*'): [name: string, values: string[]][] {
  settle();
  const result: [string, string[]][] = [];
  for (const element of document.body.querySelectorAll(selector))
    // A picture never has a pseudo-element, but Firefox gives it styles.
    for (const pseudo of element instanceof HTMLImageElement ? [''] : ['', '::before', '::after']) {
      const style = getComputedStyle(element, pseudo);
      // The browser draws a pseudo-element only with this.
      if (pseudo && (style.content === 'none' || style.content === 'normal')) continue;
      const values = [...style]
        .filter((name) => !name.startsWith('--'))
        .map((name) => `${name}: ${style.getPropertyValue(name)}`);
      result.push([
        `${element.tagName.toLowerCase()}.${element.getAttribute('class') ?? ''}${pseudo}`,
        values,
      ]);
    }
  return result;
}

const examples: [string, ReactElement][] = [
  ...Object.entries(parts),
  ...Object.entries(inside).map(([name, [part, around]]): [string, ReactElement] => [name, around(part)]),
];

test.each(examples)('%s has the same design with only its files', async (_, part) => {
  const used = [...componentsIn(part)].map(fileOf);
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
  const used = [...componentsIn(part)].map(fileOf);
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
