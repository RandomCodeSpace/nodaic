import { useEffect, useRef, type RefObject } from 'react';
import { markMore } from './scroll-row.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

/** One observer for all tables of a page, and what each box does with a new size. */
let observer: ResizeObserver | undefined;
const boxes = new WeakMap<Element, () => void>();

/** In a function without an element, or the observer would hold the first one for the life of the page. */
function watch(): ResizeObserver {
  observer ??= new ResizeObserver((entries) => {
    const changed = new Set(entries.map(({ target }) => (boxes.has(target) ? target : target.parentElement)));
    for (const one of changed) if (one) boxes.get(one)?.();
  });
  return observer;
}

/** Without this, a script marks the edges that have more. */
let edgesMove: boolean | undefined;

function update(box: HTMLElement): void {
  box.toggleAttribute('data-scrolled', box.scrollTop > 0);
  edgesMove ??= CSS.supports('animation-timeline: scroll()');
  if (!edgesMove) markMore(box, box);
}

/** The attributes of a box that scrolls. A box with a tab stop needs a role and a name for a screen reader. */
const stopAttributes = ['tabindex', 'role', 'aria-labelledby', 'aria-label'];

/** The box has the name of its table. A table in Markdown has none, and then its heads say what it is. */
function nameBox(box: HTMLElement, table: HTMLTableElement): void {
  const by = table.getAttribute('aria-labelledby');
  const heads = [...(table.tHead?.rows[0]?.cells ?? [])].map((cell) => cell.textContent.trim());
  const name =
    table.getAttribute('aria-label') ?? table.caption?.textContent ?? heads.filter(Boolean).join(', ');
  // Not a `region`: a long page would have a landmark for each table.
  box.setAttribute('role', 'group');
  if (by) box.setAttribute('aria-labelledby', by);
  else box.removeAttribute('aria-labelledby');
  if (!by && name) box.setAttribute('aria-label', name.slice(0, 200));
  else box.removeAttribute('aria-label');
}

/** The keyboard needs a tab stop to scroll. A table that has room has none. */
function markStop(box: HTMLElement): void {
  const table = box.querySelector('table');
  if (box.scrollWidth > box.clientWidth + 1 || box.scrollHeight > box.clientHeight + 1) {
    box.tabIndex = 0;
    if (table) nameBox(box, table);
  } else if (document.activeElement !== box) for (const name of stopAttributes) box.removeAttribute(name);
}

/** A column with some words needs room for them, and one with sentences needs more. */
const words = 16;
const sentence = 28;
/** The name of a row that is not longer stays in one line, for example "Step 12". */
const name = 12;

const nothing = /^(?:[-–—]|n\/a)?$/i;
const number =
  /^[~≈<>≤≥]?\s?[-−+]?\s?[$€£¥₹]?\s?(?:(?:\d{1,3}(?:[ ,.'’\u00A0\u202F]\d{3})+|\d+)(?:[.,]\d+)?\s?(?:[%€$£¥₹°]|\p{L}{1,5}(?:\/\p{L}{1,3})?)?\s?){1,3}$/u;

/** A column of numbers, with or without units. Its cells stand at the end. Dates and versions are no numbers. */
export function areNumbers(texts: Iterable<string>): boolean {
  let some = false;
  for (const text of texts) {
    const short = text.length > 24 ? undefined : text.trim();
    if (short === undefined) return false;
    if (nothing.test(short)) continue;
    if (!number.test(short)) return false;
    some = true;
  }
  return some;
}

/**
 * Marks what the CSS cannot know: a column of numbers stands at the end, a short number with its unit, or a date, stays
 * in one line, and a column with sentences has a smallest width.
 */
function markCells(table: HTMLTableElement): void {
  const long = new Map<number, number>();
  const columns: string[][] = [];
  for (const row of [...table.tBodies].flatMap((body) => Array.from(body.rows)))
    for (const [index, cell] of [...row.cells].entries()) {
      if (cell.colSpan > 1) continue;
      const text = (cell.textContent ?? '').trim();
      (columns[index] ??= []).push(text);
      const short = text.length <= words && /^[^\p{L}\d]{0,2}\d/u.test(text);
      cell.toggleAttribute('data-nd-line', short || (index === 0 && text.length <= name));
      if (text.length >= words && /\s/.test(text))
        long.set(index, Math.max(long.get(index) ?? 0, text.length));
    }
  // The first column starts at the edge of the text.
  const numbers = columns.map((texts, index) => index > 0 && areNumbers(texts));
  for (const row of table.rows)
    for (const [index, cell] of [...row.cells].entries())
      cell.toggleAttribute('data-nd-number', cell.colSpan === 1 && numbers[index] === true);
  for (const [index, cell] of [...(table.rows[0]?.cells ?? [])].entries()) {
    const length = long.get(index);
    if (length === undefined) delete cell.dataset['ndLong'];
    else cell.dataset['ndLong'] = length >= sentence ? 'text' : '';
  }
}

/**
 * The box that scrolls around a table: its tab stop, its soft edges and the marks of its cells. `onChange` runs after a
 * new size and after a scroll. A table that nobody touches has only the one observer of the page.
 */
export function useTableBox(table: RefObject<HTMLTableElement | null>, onChange?: () => void): void {
  const newest = useRef(onChange);
  useLayoutEffect(() => {
    newest.current = onChange;
    if (!table.current) return;
    markCells(table.current);
    const box = table.current.parentElement;
    // The name can change with the table.
    if (box?.hasAttribute('tabindex')) nameBox(box, table.current);
  });
  useEffect(() => {
    const element = table.current;
    const box = element?.parentElement;
    if (!element || !box) return undefined;
    const shared = watch();
    // The focus must not go away because the window became wider. So the box can keep its stop until here.
    const leave = (): void => {
      if (box.hasAttribute('tabindex')) markStop(box);
    };
    const scroll = (): void => {
      update(box);
      newest.current?.();
    };
    boxes.set(box, () => {
      markStop(box);
      scroll();
    });
    shared.observe(box);
    shared.observe(element);
    box.addEventListener('scroll', scroll, { passive: true });
    box.addEventListener('blur', leave);
    return () => {
      boxes.delete(box);
      shared.unobserve(box);
      shared.unobserve(element);
      box.removeEventListener('scroll', scroll);
      box.removeEventListener('blur', leave);
    };
  }, [table]);
}
