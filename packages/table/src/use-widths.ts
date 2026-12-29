import { useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { useEvent, useStartEffect } from './use-value.ts';

const smallest = 48;
const noColumns: ReadonlySet<string> = new Set();

interface Part {
  /** The key of the column. The parts for the selection and the actions have none. */
  key: string | undefined;
  head: HTMLTableCellElement | undefined;
  col: HTMLElement;
  handle: HTMLElement | null;
  width: number;
}

interface Widths {
  /** How many columns have room. */
  visible: number;
  /** The keys of the columns whose words have no room. They go into the row that opens. */
  folded: ReadonlySet<string>;
  /** The keys of all columns that are not visible, also because of `from`. */
  away: ReadonlySet<string>;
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
  /** The widths stay when the rows change, but not if a word of a new row has no room. */
  rows: readonly unknown[],
): Widths {
  const [visible, setVisible] = useState<number>();
  const [folded, setFolded] = useState(noColumns);
  const [away, setAway] = useState(noColumns);
  const chosen = useRef(new Map<string, number>());
  /** The width of the longest word in each column. */
  const words = useRef(new Map<string, number>());

  const measure = useEvent((): void => {
    const element = table.current;
    if (!element || element.clientWidth === 0) return;
    const box = element.parentElement?.clientWidth ?? 0;
    const parts = readParts(element);
    const least = readWords(element, parts);
    words.current = new Map(parts.map((part, index) => [part.key ?? '', least[index] ?? 0]));
    const next = columnsToFold(element, parts, least, box);
    // React draws the columns that stay, and then this runs again.
    if (!same(next, folded)) {
      setFolded(next);
      return;
    }
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
    for (const { col } of parts) {
      const start = Number(col.dataset['width']);
      col.style.width = start > 0 ? `${String(start * rem)}px` : '';
    }
    for (const part of parts) part.width = part.head?.getBoundingClientRect().width ?? 0;
    const shown = parts.filter((part) => part.width > 0);
    setVisible(shown.length);
    const gone = new Set(parts.flatMap(({ key, width }) => (key !== undefined && width === 0 ? [key] : [])));
    if (!same(gone, away)) setAway(gone);
    fit(shown, box, chosen.current, words.current);
    apply(element, shown);
  });

  const resize = useEvent((key: string, change: number) => {
    const element = table.current;
    if (!element) return;
    const shown = readParts(element).filter((part) => part.width > 0);
    const at = shown.findIndex((part) => part.key === key);
    const next = shown[at + 1];
    const own = shown[at];
    if (!own || next?.key === undefined) return;
    // A word stays in one piece here too. The browser gives parts of a pixel.
    const ownLeast = Math.max(smallest, words.current.get(key) ?? 0);
    const nextLeast = Math.max(smallest, words.current.get(next.key) ?? 0);
    const step = Math.max(ownLeast - own.width, Math.min(next.width - nextLeast, change));
    if (Math.sign(step) !== Math.sign(change)) return;
    own.width += step;
    next.width -= step;
    for (const part of shown) if (part.key !== undefined) chosen.current.set(part.key, part.width);
    apply(element, shown);
  });

  useStartEffect(measure, [measure, version, folded]);

  useStartEffect(() => {
    const element = table.current;
    const box = element?.parentElement;
    if (!element || !box) return undefined;
    const cells = heads(element);
    // The width of the box, and which columns have room. A larger text also changes the second one.
    const state = (): string => [box.clientWidth, ...cells.map((head) => head.offsetWidth > 0)].join(' ');
    let last = state();
    let frame = 0;
    const read = (): void => {
      frame = 0;
      if (state() === last) return;
      flushSync(measure);
      last = state();
    };
    // Not in the callback itself. An open row comes or goes with the columns, and that changes the height of a
    // long list. TanStack observes this height, and the browser reports a change in a callback as an error.
    const observer = new ResizeObserver(() => {
      if (frame === 0 && state() !== last) frame = requestAnimationFrame(read);
    });
    // The line before the table is as wide as the box, but it does not change its height with the rows. The
    // browser reports an error if the height of an observed box changes here.
    for (const target of [element.previousElementSibling ?? box, ...cells]) observer.observe(target);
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
      cancelAnimationFrame(frame);
    };
  }, [table, measure, version]);

  const checkRows = useEvent(() => {
    const element = table.current;
    if (!element || element.clientWidth === 0) return;
    const parts = readParts(element).filter((part) => part.width > 0);
    const least = readWords(element, parts, false);
    apply(element, parts);
    if (parts.some((part, index) => part.key !== undefined && (least[index] ?? 0) > part.width + 1))
      measure();
  });
  useStartEffect(checkRows, [checkRows, rows]);

  return { visible: visible ?? Infinity, folded, away, resize };
}

function same(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  return a.size === b.size && [...a].every((key) => b.has(key));
}

function heads(table: HTMLTableElement): HTMLTableCellElement[] {
  return [...(table.tHead?.rows[0]?.cells ?? [])];
}

function readParts(table: HTMLTableElement): Part[] {
  const cells = heads(table);
  return [...table.querySelectorAll('col')].map((col, index) => ({
    key: col.dataset['key'],
    head: cells[index],
    col,
    handle: cells[index]?.querySelector<HTMLElement>('[role=separator]') ?? null,
    width: cells[index]?.getBoundingClientRect().width ?? 0,
  }));
}

/** Makes the table as narrow as its longest words, and reads the columns. It is over before the browser paints. */
function readWords(table: HTMLTableElement, parts: readonly Part[], withFolded = true): number[] {
  table.toggleAttribute('data-measure', withFolded);
  setLayout(table, 'auto');
  table.style.width = '1px';
  for (const { col } of parts) col.style.width = '';
  const least = parts.map(({ key, head }) => {
    const width = head?.getBoundingClientRect().width ?? 0;
    if (!head || width === 0) return 0;
    // In an open row, the content of a column without room is not in its cell.
    const moved = [...table.querySelectorAll<HTMLElement>('dd[data-key]')]
      .filter((item) => withFolded && item.dataset['key'] === key)
      .map((item) => item.getBoundingClientRect().width);
    if (moved.length === 0) return width;
    const { paddingLeft, paddingRight } = getComputedStyle(
      table.querySelector(`tbody > tr[data-key] > :nth-child(${String(head.cellIndex + 1)})`) ?? head,
    );
    // The browser gives parts of a pixel, and the cell must have room for the same words.
    const edges = Number.parseFloat(paddingLeft) + Number.parseFloat(paddingRight) + 1;
    return Math.max(width, ...moved.map((item) => item + edges));
  });
  table.style.width = '';
  table.removeAttribute('data-measure');
  return least;
}

/** The columns without room. The first column stays, and then the columns stay in the order of `from`. */
function columnsToFold(
  table: HTMLTableElement,
  parts: readonly Part[],
  least: readonly number[],
  box: number,
): ReadonlySet<string> {
  const known = parts.map(({ key, col }, index) => ({
    key,
    from: col.dataset['from'] ?? '',
    opens: col.dataset['opens'] !== undefined,
    width: least[index] ?? 0,
  }));
  const columns = known.filter((part) => part.key !== undefined && part.width > 0);
  const fixed = sum(known.filter((part) => part.key === undefined && !part.opens).map((part) => part.width));
  const opener = known.find((part) => part.opens)?.width ?? 0;
  // The button that opens a row needs no room if nothing folds. Then its cell is there only for this.
  const always =
    table.dataset['details'] !== undefined ||
    known.some((part) => part.key !== undefined && part.width === 0);
  if (fixed + (always ? opener : 0) + sum(columns.map((part) => part.width)) <= box + 0.5) return noColumns;
  const [first, ...others] = columns;
  let room = box + 0.5 - fixed - opener - (first?.width ?? 0);
  const fold = new Set<string>();
  for (const { key = '', width } of others.toSorted((a, b) => rank(a.from) - rank(b.from))) {
    if (width <= room) room -= width;
    else fold.add(key);
  }
  return fold;
}

function rank(from: string): number {
  return ['', 's', 'm', 'l'].indexOf(from);
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

/** Shares the room: as the user chose, or else as the browser did, but never below the longest word. */
function fit(
  shown: readonly Part[],
  box: number,
  chosen: ReadonlyMap<string, number>,
  words: ReadonlyMap<string, number>,
): void {
  const columns = shown.filter((part) => part.key !== undefined);
  let room = box - sum(shown.map((part) => (part.key === undefined ? part.width : 0)));
  // A column that the user did not change yet has the width from the browser.
  let open = columns.map((part) => ({
    part,
    wanted: chosen.get(part.key ?? '') ?? part.width,
    least: words.get(part.key ?? '') ?? 0,
  }));
  if (sum(open.map(({ least }) => least)) < room) {
    let small = open;
    do {
      const scale = room / sum(open.map(({ wanted }) => wanted));
      small = open.filter(({ wanted, least }) => wanted * scale < least);
      for (const { part, least } of small) part.width = least;
      room -= sum(small.map(({ least }) => least));
      open = open.filter((item) => !small.includes(item));
    } while (small.length > 0 && open.length > 0);
  }
  const wanted = sum(open.map((item) => item.wanted));
  for (const item of open) item.part.width = (item.wanted / wanted) * Math.max(0, room);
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
