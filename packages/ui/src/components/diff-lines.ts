// The lines of a change or of a complete file, and what changed in a line. Only data: nothing here knows the page.

import type { DiffHunk } from './diff-parse.ts';
import { textOf } from './code-lines.ts';

export type DiffSide = 'old' | 'new';

/** A line of the old or of the new file. A removed line is only in the old one. */
export interface DiffPlace {
  side: DiffSide;
  line: number;
}

export type LineKind = 'context' | 'added' | 'removed' | 'no-newline';

/** Some lines that belong together: a hunk, or a complete file. Nothing is copied, because a page can have 30,000 lines. */
export interface Source {
  count: number;
  kind: (at: number) => LineKind;
  text: (at: number) => string;
  /** The text of the line that it is compared with. */
  other: (at: number) => string | undefined;
  /** A complete file has one number for each line, also for a removed one. */
  isCode: boolean;
  /** Where a line stands if the old and the new lines are side by side. */
  half?: (at: number) => Half;
}

/** `pair`: the new line of a row whose old line comes directly before it. All others start a row. */
export type Half = 'both' | 'old' | 'new' | 'pair';

/** A row of two sides starts here, so the lines can be cut before it. With one column, each line is a row. */
export const startsRow = (source: Source, at: number): boolean =>
  at >= source.count || source.half?.(at) !== 'pair';

/** If the line counts in the old file and in the new one: 1 or 0. */
export function countsOf(source: Source, at: number): readonly [old: number, fresh: number] {
  if (source.isCode) return [1, 1];
  const kind = source.kind(at);
  return [kind === 'context' || kind === 'removed' ? 1 : 0, kind === 'context' || kind === 'added' ? 1 : 0];
}

const longLine = 400;
const longRun = 40;
const longHunk = 2000;

const hunkSources = new WeakMap<DiffHunk, Source>();

export function hunkSource(hunk: DiffHunk): Source {
  const known = hunkSources.get(hunk);
  if (known) return known;
  const { lines } = hunk;
  let others: ReadonlyMap<number, string> | undefined;
  const own: Source = {
    count: lines.length,
    kind: (at) => lines[at]?.kind ?? 'context',
    text: (at) => lines[at]?.text ?? '',
    // Only for the lines that a person sees.
    other: (at) => (others ??= compare(lines)).get(at),
    isCode: false,
  };
  hunkSources.set(hunk, own);
  return own;
}

const pairedSources = new WeakMap<DiffHunk, Source>();

/**
 * The same lines in the order of the rows of two sides: a removed line, then the added one that took its place. So all that
 * knows the place of a line works in both forms.
 */
export function pairedSource(hunk: DiffHunk): Source {
  const known = pairedSources.get(hunk);
  if (known) return known;
  const source = hunkSource(hunk);
  const { lines } = hunk;
  const order: number[] = [];
  const halves: Half[] = [];
  const add = (at: number, half: Half): void => {
    order.push(at);
    halves.push(half);
  };
  let at = 0;
  /** The lines of one kind, each one with the note that it has no line end. */
  const run = (kind: LineKind): number[] => {
    const found: number[] = [];
    if (lines[at]?.kind !== kind) return found;
    for (; lines[at]?.kind === kind || lines[at]?.kind === 'no-newline'; at += 1) found.push(at);
    return found;
  };
  while (at < lines.length) {
    const [removed, added] = [run('removed'), run('added')];
    for (let row = 0; row < Math.max(removed.length, added.length); row += 1) {
      const [old, fresh] = [removed[row], added[row]];
      if (old !== undefined) add(old, 'old');
      if (fresh !== undefined) add(fresh, old === undefined ? 'new' : 'pair');
    }
    if (removed.length + added.length > 0) continue;
    add(at, 'both');
    at += 1;
  }
  const lineAt = (place: number): number => order[place] ?? place;
  const own: Source = {
    count: lines.length,
    kind: (place) => source.kind(lineAt(place)),
    text: (place) => source.text(lineAt(place)),
    other: (place) => source.other(lineAt(place)),
    isCode: false,
    half: (place) => halves[place] ?? 'both',
  };
  pairedSources.set(hunk, own);
  return own;
}

/** `kinds`: 1 for an added line and 2 for a removed one, by the number of the line. */
export function codeSource(lines: readonly string[], kinds: Uint8Array | undefined): Source {
  return {
    count: lines.length,
    kind: (at) => (kinds?.[at + 1] === 1 ? 'added' : kinds?.[at + 1] === 2 ? 'removed' : 'context'),
    text: (at) => textOf(lines, at + 1),
    other: () => undefined,
    isCode: true,
  };
}

/** Connects each removed line with the added line that took its place. */
function compare(lines: DiffHunk['lines']): ReadonlyMap<number, string> {
  const others = new Map<number, string>();
  if (lines.length > longHunk) return others;
  let at = 0;
  const run = (kind: LineKind): number[] => {
    const found: number[] = [];
    for (; lines[at]?.kind === kind || lines[at]?.kind === 'no-newline'; at++)
      if (lines[at]?.kind === kind) found.push(at);
    return found;
  };
  while (at < lines.length) {
    if (lines[at]?.kind !== 'removed') {
      at++;
      continue;
    }
    const removed = run('removed');
    const added = run('added');
    if (removed.length > longRun || added.length > longRun) continue;
    for (const [index, before] of removed.entries()) {
      const after = added[index];
      if (after === undefined) continue;
      const [old, fresh] = [lines[before]?.text ?? '', lines[after]?.text ?? ''];
      if (old.length > longLine || fresh.length > longLine) continue;
      others.set(before, fresh);
      others.set(after, old);
    }
  }
  return others;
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
