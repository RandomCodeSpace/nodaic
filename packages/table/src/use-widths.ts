import { useCallback, useRef, useState, type RefObject } from 'react';
import { useEvent, useStartEffect } from './use-value.ts';

const smallest = 48;

interface Part {
  /** The key of the column. The parts for the selection and the actions have none. */
  key: string | undefined;
  col: HTMLElement;
  handle: HTMLElement | null;
  width: number;
}

interface Widths {
  /** How many columns have room. */
  visible: number;
  /** Makes a column wider or narrower. The columns after it give or take the room. */
  resize: (key: string, change: number) => void;
}

/**
 * Lets the browser find the best widths for the first rows, and then fixes them. So a scroll does not
 * move the columns, and the table is never wider than its box. The widths go through the CSSOM,
 * because the content policy blocks `style` attributes.
 */
export function useWidths(
  table: RefObject<HTMLTableElement | null>,
  /** The widths are found again when this changes. */
  version: string,
): Widths {
  const [visible, setVisible] = useState<number>();
  const chosen = useRef(new Map<string, number>());

  const measure = useCallback((): void => {
    const element = table.current;
    if (!element || element.clientWidth === 0) return;
    const parts = readParts(element);
    setLayout(element, 'auto');
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
    for (const { col } of parts) {
      const start = Number(col.dataset['width']);
      col.style.width = start > 0 ? `${String(start * rem)}px` : '';
    }
    const cells = element.tHead?.rows[0]?.cells ?? [];
    parts.forEach((part, index) => {
      part.width = cells[index]?.getBoundingClientRect().width ?? 0;
    });
    const shown = parts.filter((part) => part.width > 0);
    setVisible(shown.length);
    fitChosen(shown, chosen.current);
    fitBox(shown, element.parentElement?.clientWidth ?? 0);
    apply(element, shown);
  }, [table]);

  const resize = useEvent((key: string, change: number) => {
    const element = table.current;
    if (!element) return;
    const shown = readParts(element).filter((part) => part.width > 0);
    const at = shown.findIndex((part) => part.key === key);
    const next = shown[at + 1];
    const own = shown[at];
    if (!own || next?.key === undefined) return;
    const step = Math.max(smallest - own.width, Math.min(next.width - smallest, change));
    if (own.width < smallest || next.width < smallest || step === 0) return;
    own.width += step;
    next.width -= step;
    for (const part of shown) if (part.key !== undefined) chosen.current.set(part.key, part.width);
    apply(element, shown);
  });

  useStartEffect(() => {
    const element = table.current;
    const box = element?.parentElement;
    if (!element || !box) return undefined;
    measure();
    const heads = [...(element.tHead?.rows[0]?.cells ?? [])];
    // The width of the box, and which columns have room. A larger text also changes the second one.
    const state = (): string => [box.clientWidth, ...heads.map((head) => head.offsetWidth > 0)].join(' ');
    let last = state();
    const observer = new ResizeObserver(() => {
      const next = state();
      if (next === last) return;
      last = next;
      measure();
    });
    for (const target of [box, ...heads]) observer.observe(target);
    let active = true;
    // The text gets its real width when the font of the look is there.
    const again = async (): Promise<void> => {
      await document.fonts.ready;
      if (active) measure();
    };
    void again();
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [table, measure, version]);

  return { visible: visible ?? Infinity, resize };
}

function readParts(table: HTMLTableElement): Part[] {
  const heads = table.tHead?.rows[0]?.cells ?? [];
  return [...table.querySelectorAll('col')].map((col, index) => ({
    key: col.dataset['key'],
    col,
    handle: heads[index]?.querySelector<HTMLElement>('[role=separator]') ?? null,
    width: heads[index] ? heads[index].getBoundingClientRect().width : 0,
  }));
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** Gives the columns the part of the room that the user gave them before. */
function fitChosen(shown: readonly Part[], chosen: ReadonlyMap<string, number>): void {
  const known = shown.filter((part) => part.key !== undefined && chosen.has(part.key));
  const room = sum(known.map((part) => part.width));
  const wanted = sum(known.map((part) => chosen.get(part.key ?? '') ?? 0));
  for (const part of known) part.width = ((chosen.get(part.key ?? '') ?? 0) / wanted) * room;
}

/** Long words can make the columns wider than the box. Then each column gives a part of its room. */
function fitBox(shown: readonly Part[], box: number): void {
  const fixed = sum(shown.map((part) => (part.key === undefined ? part.width : 0)));
  const free = sum(shown.map((part) => (part.key === undefined ? 0 : part.width)));
  if (fixed + free <= box) return;
  for (const part of shown) if (part.key !== undefined) part.width *= Math.max(0, box - fixed) / free;
}

function setLayout(table: HTMLTableElement, layout: 'auto' | 'fixed'): void {
  table.style.tableLayout = layout;
}

function apply(table: HTMLTableElement, shown: readonly Part[]): void {
  setLayout(table, 'fixed');
  for (const { col, handle, width } of shown) {
    col.style.width = `${String(width)}px`;
    handle?.setAttribute('aria-valuenow', String(Math.round(width)));
  }
}
