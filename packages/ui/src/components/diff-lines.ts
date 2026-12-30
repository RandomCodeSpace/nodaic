// The lines of a diff, cut into slices. Only data: nothing here knows the page.

import type { DiffHunk } from './diff-parse.ts';

export type DiffSide = 'old' | 'new';

/** A line of the old or of the new file. A removed line is only in the old one. */
export interface DiffPlace {
  side: DiffSide;
  line: number;
}

/** A line, or the bar of a hunk. */
export interface Item {
  kind: 'bar' | 'context' | 'added' | 'removed' | 'no-newline';
  text: string;
  /** Its number in the old file, or 0. */
  old: number;
  /** Its number in the new file, or 0. */
  new: number;
  /** The text of the line that it is compared with. */
  other: string | undefined;
  /** For a bar: the index of its hunk, its last lines, and the unchanged lines before it. */
  hunk: number;
  oldEnd: number;
  newEnd: number;
  before: number;
}

export type Slice = readonly Item[];

export interface Lines {
  slices: readonly Slice[];
  /** The number of lines in all hunks, also of those that are cut. */
  total: number;
  /** False if some lines are cut. */
  complete: boolean;
  /** The digits of the largest number. */
  digits: number;
  /** The slice of a line and its place there. */
  find: (place: DiffPlace) => readonly [slice: number, item: number] | undefined;
}

export const sliceSize = 50;
const longLine = 400;
const longRun = 40;
const longHunk = 2000;

/** Cuts the hunks into slices, with `limit` lines at most. A slice that is equal to the one from before is the same object. */
export function cutLines(
  hunks: readonly DiffHunk[],
  limit: number,
  last: Lines | undefined,
  /** Without it, the first hunk has a bar only if there is something to say. */
  allBars = true,
): Lines {
  const items: Item[] = [];
  let total = 0;
  let largest = 1;
  let oldEnd = 0;
  for (const [index, hunk] of hunks.entries()) {
    const room = limit - total;
    total += hunk.lines.length;
    if (room <= 0) continue;
    let old = hunk.oldStart;
    let fresh = hunk.newStart;
    const bar = make('bar', hunk.title ?? '', old, fresh);
    bar.hunk = index;
    bar.before = Math.max(0, old - oldEnd - 1);
    if (allBars || index > 0 || bar.before > 0 || bar.text) items.push(bar);
    const first = items.length;
    for (const line of hunk.lines) {
      if (line.kind === 'added') items.push(make('added', line.text, 0, fresh++));
      else if (line.kind === 'removed') items.push(make('removed', line.text, old++, 0));
      else if (line.kind === 'no-newline') items.push(make('no-newline', '', 0, 0));
      else items.push(make('context', line.text, old++, fresh++));
    }
    bar.oldEnd = old - 1;
    bar.newEnd = fresh - 1;
    oldEnd = old - 1;
    largest = Math.max(largest, bar.oldEnd, bar.newEnd);
    if (hunk.lines.length <= longHunk) compare(items, first);
    if (hunk.lines.length > room) items.length = first + room;
  }

  const slices: Slice[] = [];
  for (let at = 0; at < items.length; at += sliceSize) {
    const slice = items.slice(at, at + sliceSize);
    const before = last?.slices[slices.length];
    slices.push(before && same(before, slice) ? before : slice);
  }

  let places: Map<string, readonly [number, number]> | undefined;
  return {
    slices,
    total,
    complete: total <= limit,
    digits: String(largest).length,
    find: (place) => {
      // Most diffs have no comment, so nobody asks.
      places ??= new Map(
        slices.flatMap((slice, index) =>
          slice.flatMap((item, at) =>
            item.kind === 'bar'
              ? []
              : (['old', 'new'] as const).flatMap((side) =>
                  item[side] ? [[keyOf({ side, line: item[side] }), [index, at]] as const] : [],
                ),
          ),
        ),
      );
      return places.get(keyOf(place));
    },
  };
}

function make(kind: Item['kind'], text: string, old: number, fresh: number): Item {
  return { kind, text, old, new: fresh, other: undefined, hunk: 0, oldEnd: 0, newEnd: 0, before: 0 };
}

export function keyOf({ side, line }: DiffPlace): string {
  return `${side} ${String(line)}`;
}

/** Where a comment on this item belongs. */
export function placeOf(item: Item | undefined): DiffPlace | undefined {
  if (!item || item.kind === 'bar') return undefined;
  if (item.new) return { side: 'new', line: item.new };
  return item.old ? { side: 'old', line: item.old } : undefined;
}

const fields = ['kind', 'text', 'old', 'new', 'other', 'hunk', 'oldEnd', 'newEnd', 'before'] as const;

function same(a: Slice, b: Slice): boolean {
  return (
    a.length === b.length &&
    a.every((item, at) => {
      const other = b[at];
      return other !== undefined && fields.every((name) => item[name] === other[name]);
    })
  );
}

/** Connects each removed line with the added line that took its place. */
function compare(items: Item[], first: number): void {
  let at = first;
  const run = (kind: Item['kind']): Item[] => {
    const found: Item[] = [];
    for (; items[at]?.kind === kind || items[at]?.kind === 'no-newline'; at++) {
      const item = items[at];
      if (item?.kind === kind) found.push(item);
    }
    return found;
  };
  while (at < items.length) {
    if (items[at]?.kind !== 'removed') {
      at++;
      continue;
    }
    const removed = run('removed');
    const added = run('added');
    if (removed.length > longRun || added.length > longRun) continue;
    for (const [index, before] of removed.entries()) {
      const after = added[index];
      if (!after || before.text.length > longLine || after.text.length > longLine) continue;
      before.other = after.text;
      after.other = before.text;
    }
  }
}

const words = /[\p{L}\p{N}_]+|\s+|[^\p{L}\p{N}_\s]/gu;

/** The parts of a line. `true` marks the words that the other line does not have. */
export function changedParts(text: string, other: string): (readonly [text: string, changed: boolean])[] {
  const a = text.match(words) ?? [];
  const b = other.match(words) ?? [];
  const least = Math.min(a.length, b.length);
  let start = 0;
  while (start < least && a[start] === b[start]) start++;
  let end = 0;
  while (end < least - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;

  // The longest list of words that both lines have in the same order
  const [rows, columns] = [a.length - start - end, b.length - start - end];
  const wide = columns + 1;
  const table = new Uint16Array((rows + 1) * wide);
  const value = (row: number, column: number): number => table[row * wide + column] ?? 0;
  for (let row = rows - 1; row >= 0; row--)
    for (let column = columns - 1; column >= 0; column--)
      table[row * wide + column] =
        a[start + row] === b[start + column]
          ? value(row + 1, column + 1) + 1
          : Math.max(value(row + 1, column), value(row, column + 1));
  const changed = a.map((_, at) => at >= start && at < a.length - end);
  for (let row = 0, column = 0; row < rows && column < columns;)
    if (a[start + row] === b[start + column]) {
      changed[start + row] = false;
      row++;
      column++;
    } else if (value(row + 1, column) >= value(row, column + 1)) row++;
    else column++;

  // If the lines have no word in common, a mark on all of them says nothing.
  if (!a.some((word, at) => !changed[at] && word.trim() !== '')) return [[text, false]];
  const parts: [string, boolean][] = [];
  for (const [at, word] of a.entries()) {
    // One line under two changed words, and not one for each.
    const mark = Boolean(changed[at] || (word.trim() === '' && changed[at - 1] && changed[at + 1]));
    const part = parts.at(-1);
    if (part && part[1] === mark) part[0] += word;
    else parts.push([word, mark]);
  }
  return parts;
}
