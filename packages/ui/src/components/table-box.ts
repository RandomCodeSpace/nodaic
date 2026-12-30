import { useEffect, useRef, type RefObject } from 'react';
import { markMore } from './scroll-row.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

/** One observer for all tables of a page, and what each box does with a new size. */
let observer: ResizeObserver | undefined;
const boxes = new WeakMap<Element, () => void>();

/** Without this, a script marks the edges that have more. */
let edgesMove: boolean | undefined;

function update(box: HTMLElement): void {
  box.toggleAttribute('data-scrolled', box.scrollTop > 0);
  edgesMove ??= CSS.supports('animation-timeline: scroll()');
  if (!edgesMove) markMore(box, box);
}

/** The keyboard needs a tab stop to scroll. A table that has room has none. */
function markStop(box: HTMLElement): void {
  if (box.scrollWidth > box.clientWidth + 1 || box.scrollHeight > box.clientHeight + 1) box.tabIndex = 0;
  // The focus must not go away because the window became wider.
  else if (document.activeElement !== box) box.removeAttribute('tabindex');
}

/** A column with sentences needs room for some words. */
const sentence = 16;

/**
 * Marks what the CSS cannot know: a short number with its unit, or a date, stays in one line, and a column with
 * sentences has a smallest width on a phone.
 */
function markCells(table: HTMLTableElement): void {
  const long = new Set<number>();
  for (const body of table.tBodies)
    for (const row of body.rows)
      for (const [index, cell] of [...row.cells].entries()) {
        const text = cell.colSpan > 1 ? '' : (cell.textContent ?? '').trim();
        cell.toggleAttribute('data-nd-line', text.length <= sentence && /^[^\p{L}\d]{0,2}\d/u.test(text));
        if (text.length >= sentence && /\s/.test(text)) long.add(index);
      }
  for (const [index, cell] of [...(table.rows[0]?.cells ?? [])].entries())
    cell.toggleAttribute('data-nd-long', long.has(index));
}

/**
 * The box that scrolls around a table: its tab stop, its soft edges and the marks of its cells. `onChange` runs after a
 * new size and after a scroll. A table that nobody touches has only the one observer of the page.
 */
export function useTableBox(table: RefObject<HTMLTableElement | null>, onChange?: () => void): void {
  const newest = useRef(onChange);
  useLayoutEffect(() => {
    newest.current = onChange;
    if (table.current) markCells(table.current);
  });
  useEffect(() => {
    const element = table.current;
    const box = element?.parentElement;
    if (!element || !box) return undefined;
    observer ??= new ResizeObserver((entries) => {
      const changed = new Set(
        entries.map(({ target }) => (boxes.has(target) ? target : target.parentElement)),
      );
      for (const one of changed) if (one) boxes.get(one)?.();
    });
    const shared = observer;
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
    return () => {
      boxes.delete(box);
      shared.unobserve(box);
      shared.unobserve(element);
      box.removeEventListener('scroll', scroll);
    };
  }, [table]);
}
