// Gives each component texts and lists that a designer does not think of. Nothing may go out of its box.
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { inside, parts } from './parts.tsx';
import { setLook } from './setup.ts';

/** The properties that hold a text for the user. All others have a meaning for the program. */
const texts = new Set([
  'actions',
  'alt',
  'aside',
  'brand',
  'caption',
  'change',
  'children',
  'code',
  'confirmLabel',
  'content',
  'description',
  'detail',
  'empty',
  'end',
  'error',
  'errorText',
  'header',
  'hint',
  'label',
  'legend',
  'mark',
  'message',
  'name',
  'preview',
  'shortcut',
  'start',
  'summary',
  'text',
  'time',
  'title',
  'tooltip',
  'valueText',
]);

/** The properties with entries of the same kind. */
const lists = new Set(['errors', 'images', 'items', 'options', 'panes', 'parts', 'rows', 'states', 'steps']);
/** Children that are entries. */
const rows = new Set(['AvatarGroup', 'ButtonGroup', 'List', 'Timeline']);

type Change = (text: string) => string;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** The same value with other texts. */
function change(value: unknown, to: Change): unknown {
  if (typeof value === 'string') return to(value);
  if (Array.isArray(value)) return value.map((part) => change(part, to));
  if (isValidElement(value)) return changeElement(value, to);
  if (!isObject(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([name, part]) => [name, changeNamed(name, part, to)]));
}

function changeNamed(name: string, value: unknown, to: Change): unknown {
  if (texts.has(name)) return change(value, to);
  // An entry of a list has texts of its own.
  return typeof value === 'string' || (Array.isArray(value) && typeof value[0] === 'string')
    ? value
    : change(value, to);
}

function changeElement(element: ReactElement, to: Change): ReactElement {
  if (!isObject(element.props)) return element;
  const next = Object.entries(element.props).map(([name, value]) => [name, changeNamed(name, value, to)]);
  // The `name` of a control is for the form.
  const own = element.type === parts.Avatar?.type ? {} : { name: element.props['name'] };
  const { children, ...rest } = { ...Object.fromEntries(next), ...own };
  return children === undefined
    ? cloneElement(element, rest)
    : cloneElement(element, rest, ...(Array.isArray(children) ? children : [children]));
}

/** Fifty entries in each list, with their own keys. */
function many(element: ReactElement, name: string): ReactElement {
  if (!isObject(element.props)) return element;
  const next: Record<string, unknown> = {};
  for (const [property, value] of Object.entries(element.props)) {
    if (lists.has(property) && Array.isArray(value)) next[property] = repeat(value);
    if (property === 'children' && rows.has(name)) {
      const all = Array.isArray(value) ? value : [value];
      next[property] = Array.from({ length: 50 }, (_, index) =>
        cloneElement(all[index % all.length], { key: index }),
      );
    }
  }
  return cloneElement(element, next);
}

function repeat(entries: readonly unknown[]): unknown[] {
  return Array.from({ length: 50 }, (_, index) => {
    const entry = entries[index % entries.length];
    if (!isObject(entry) || index < entries.length) return entry;
    const unique = Object.entries(entry).map(([name, value]) => [
      name,
      ['id', 'key', 'value', 'href', 'label', 'src'].includes(name) && typeof value === 'string'
        ? `${value}${String(index)}`
        : value,
    ]);
    // Only the first folder is open.
    return { ...Object.fromEntries(unique), children: undefined };
  });
}

/** Some parts start a little before the text, so that their drawing is in line with it. */
const near = 6;

function room(element: HTMLElement | null): void {
  if (element) element.style.padding = '16px';
}

/** What is wider than its box or than the page. */
function outside(): string[] {
  const faults: string[] = [];
  const width = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > width)
    faults.push(`the page is ${String(document.documentElement.scrollWidth)} px wide`);
  for (const element of document.querySelectorAll<HTMLElement>('[class^="nd-"], [class*=" nd-"]')) {
    // A hidden text has no place, and the parts of a drawing have their own box.
    if (element.closest('.nd-hidden, svg') || !element.checkVisibility()) continue;
    const box = element.getBoundingClientRect();
    if (box.width === 0) continue;
    if (cut(element)) continue;
    const name = `${element.tagName.toLowerCase()}.${element.className}`;
    if (box.right > width + 1 || box.left < -1) faults.push(`${name} is out of the page`);
    const parent = element.parentElement?.closest<HTMLElement>('[class^="nd-"], [class*=" nd-"]');
    if (!parent || getComputedStyle(element).position !== 'static') continue;
    const around = parent.getBoundingClientRect();
    if (getComputedStyle(parent).display === 'contents' || around.width < 8) continue;
    if (box.right > around.right + near || box.left < around.left - near)
      faults.push(`${name} is out of ${parent.className}`);
    if (element.scrollWidth > element.clientWidth + near && element.clientWidth > 0 && isOpen(element))
      faults.push(`the text of ${name} is out of its box`);
  }
  return faults;
}

function isOpen(element: Element): boolean {
  // An input always cuts its text, but Safari does not say it.
  return !(element instanceof HTMLInputElement) && getComputedStyle(element).overflowX === 'visible';
}

/** True in an element that cuts what has no room, or that scrolls. */
function cut(element: Element): boolean {
  for (let at = element.parentElement; at; at = at.parentElement)
    if (!isOpen(at)) return at !== document.body;
  return false;
}

const examples: [string, ReactElement, (part: ReactElement) => ReactElement][] = [
  ...Object.entries(parts).map(
    ([name, part]) => [name, part, (given: ReactElement) => given] as [string, ReactElement, typeof same],
  ),
  ...Object.entries(inside).map(
    ([name, [part, around]]) => [name, part, around] as [string, ReactElement, typeof same],
  ),
];

function same(part: ReactElement): ReactElement {
  return part;
}

const word = 'Donaudampfschifffahrtsgesellschaft'.repeat(6).slice(0, 200);

const contents: Record<string, (part: ReactElement, name: string) => ReactNode> = {
  'an empty text': (part) => changeElement(part, () => ''),
  'a word with 200 letters': (part) => changeElement(part, () => word),
  '50 entries': many,
};

afterEach(async () => {
  document.documentElement.removeAttribute('dir');
  await page.viewport(1024, 768);
  vi.restoreAllMocks();
});

describe.each(Object.entries(contents))('%s', (_, make) => {
  test.each(examples)('%s', async (name, part, around) => {
    // Two empty labels give two equal keys. An application cannot do this without a type error.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const faults: string[] = [];
    for (const [look, direction, width] of [
      ['paper', 'ltr', 320],
      ['transit', 'rtl', 320],
      ['paper', 'rtl', 900],
    ] as const) {
      setLook(look, 'light');
      document.documentElement.dir = direction;
      await page.viewport(width, 700);
      const screen = await render(<div ref={room}>{around(changeOnce(make(part, name)))}</div>);
      faults.push(...outside().map((fault) => `${look} ${direction} ${String(width)}: ${fault}`));
      await screen.unmount();
    }
    expect([...new Set(faults)].slice(0, 12)).toEqual([]);
  });
});

function changeOnce(part: ReactNode): ReactElement {
  if (!isValidElement(part)) throw new Error('No element');
  return part;
}
