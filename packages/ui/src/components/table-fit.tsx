'use client';

import { useRef, type ReactElement } from 'react';
import { useLayoutEffect } from './use-layout-effect.ts';

/** Below this width of its place, a word in a table never breaks. In CSS pixels, as in `table.css`. */
const narrow = 640;

/** A sentence in a column that is too narrow for it has more lines than this. */
const lines = 5;

interface Fit {
  box: HTMLElement;
  table: HTMLTableElement;
  /** The table shows each row as a group. */
  folded: boolean;
  /** The width that the columns needed at the last look. */
  needed: number;
  /** The width of the place at the last look. */
  at: number;
  /** The number of rows and columns. */
  content: string;
  /** It has other rows or columns, so all of them can have room again. */
  changed: boolean;
}

/** One observer for all tables of a page. It looks at a mark without a height, because a fold changes only the height. */
let sizes: ResizeObserver | undefined;
const fits = new WeakMap<Element, Fit>();
const waiting = new Set<Fit>();

function roleOf(element: Element): string {
  if (element instanceof HTMLTableElement) return 'table';
  if (element instanceof HTMLTableSectionElement) return 'rowgroup';
  if (element instanceof HTMLTableRowElement) return 'row';
  if (element.tagName === 'TD') return 'cell';
  return element.closest('thead') ? 'columnheader' : 'rowheader';
}

/** The parts of the table that lose their meaning for a screen reader when the CSS gives them a different `display`. */
function partsOf({ table }: Fit): Element[] {
  const parts: Element[] = [table];
  for (const group of [table.tHead, ...table.tBodies])
    if (group) {
      parts.push(group);
      for (const row of group.rows) parts.push(row, ...row.cells);
    }
  return parts;
}

/** Gives each cell the name of its column. */
function nameCells({ box, table }: Fit): void {
  const heads = [...(table.tHead?.rows[0]?.cells ?? [])];
  const names = heads.map((head) => head.textContent.trim());
  // Two short numbers have room beside each other. A number alone stands below the texts.
  const numbers = heads.filter((head) => head.hasAttribute('data-numeric')).length;
  box.setAttribute('data-nd-fold', numbers > 1 ? 'pairs' : 'lines');
  for (const body of table.tBodies)
    for (const row of body.rows)
      for (const [index, cell] of [...row.cells].entries())
        if (cell.colSpan === 1 && index > 0) cell.setAttribute('data-nd-name', names[index] ?? '');
}

function fold(fit: Fit): void {
  fit.folded = true;
  nameCells(fit);
  for (const part of partsOf(fit)) part.setAttribute('role', roleOf(part));
}

function unfold(fit: Fit): void {
  fit.folded = false;
  fit.box.removeAttribute('data-nd-fold');
  for (const part of partsOf(fit)) part.removeAttribute('role');
}

/** The first rows are sufficient, because the others have the same columns. */
function hasTallRow(table: HTMLTableElement): boolean {
  const most = lines * 1.5 * Number.parseFloat(getComputedStyle(table).fontSize);
  return [...(table.tBodies[0]?.rows ?? [])].slice(0, 30).some((row) => row.offsetHeight > most);
}

/** First all changes, then all questions, and then all changes again, so the browser makes the layout two times at most. */
function look(all: readonly Fit[]): void {
  const places = all.map((fit) => fit.box.clientWidth);
  // A part that nobody sees has no width.
  const seen = all.filter((_, index) => places[index] !== 0);
  for (const fit of seen) {
    const width = places[all.indexOf(fit)] ?? 0;
    const roomier = width >= fit.needed || (width >= narrow && fit.at < narrow);
    fit.at = width;
    if (fit.folded && (roomier || fit.changed)) unfold(fit);
    fit.changed = false;
  }
  const cut = seen.filter((fit) => {
    if (fit.folded) return true;
    fit.needed = fit.table.offsetWidth;
    if (fit.needed > fit.at + 1) return true;
    if (fit.at >= narrow || !hasTallRow(fit.table)) return false;
    // Nobody knows the width that the sentences need, so it looks again when the place is a little wider.
    fit.needed = fit.at + 40;
    return true;
  });
  for (const fit of cut) fold(fit);
}

/** Looks at the table before the browser draws the page. */
function ask(mark: Element, content: string): void {
  const fit = fits.get(mark);
  if (!fit) return;
  if (fit.content !== content) fit.changed = true;
  fit.content = content;
  if (waiting.size === 0)
    queueMicrotask(() => {
      const all = [...waiting];
      waiting.clear();
      look(all);
    });
  waiting.add(fit);
}

/** In a function without an element, or the observer would hold the first one for the life of the page. */
function watch(): ResizeObserver {
  sizes ??= new ResizeObserver((entries) => {
    look(entries.map(({ target }) => fits.get(target)).filter((one) => one !== undefined));
  });
  return sizes;
}

function follow(mark: Element): (() => void) | undefined {
  const box = mark.parentElement;
  const table = box?.querySelector('table');
  if (!box || !table) return undefined;
  const fit: Fit = { box, table, folded: false, needed: 0, at: 0, content: '', changed: false };
  fits.set(mark, fit);
  const shared = watch();
  shared.observe(mark);
  return () => {
    shared.unobserve(mark);
    fits.delete(mark);
    waiting.delete(fit);
  };
}

/**
 * Finds out if all columns of a table have room. If not, the table shows each row as a group: the name of the row, and
 * below it the name and the value of each column. The CSS cannot know this. `Table` itself also works in a server
 * component, so this part only sets attributes.
 */
export function TableFit({ rows, columns }: { rows: number; columns: number }): ReactElement {
  const mark = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => (mark.current ? follow(mark.current) : undefined), []);
  // The content can change with each picture of the application.
  useLayoutEffect(() => {
    if (mark.current) ask(mark.current, `${String(rows)} ${String(columns)}`);
  });
  return <span ref={mark} className="nd-table-fit nd" aria-hidden="true" />;
}
