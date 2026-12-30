// The lines of a file and their heights. Only data: nothing here knows the page.

import type { CodeKind, CodeToken } from './code-token.tsx';

/** A line, or the first and the last one of some lines. The numbers start at one. */
export type CodeRange = number | readonly [first: number, last: number];

/** Cuts a text into lines. The end of the last line is not a line. */
export function linesOf(code: string | readonly string[] | undefined): readonly string[] {
  if (Array.isArray(code)) return code;
  // An application in JavaScript can give something else.
  if (typeof code !== 'string' || code === '') return [];
  const lines = code.split('\n');
  if (lines.at(-1) === '') lines.pop();
  return lines;
}

/** A line of a file from Windows ends with a second sign, which has no form. */
export function textOf(lines: readonly string[], line: number): string {
  const text = lines[line - 1] ?? '';
  return text.endsWith('\r') ? text.slice(0, -1) : text;
}

/** A line shows no more letters than this. A copy of the line has all of them. */
export const longestLine = 100_000;

/**
 * A long text in parts. When the font of the look arrives, Chromium needs the time of the square of the length for one
 * text: one second for 200,000 letters. For parts it does not.
 */
export function textParts(text: string): string | readonly string[] {
  return text.length > 5000 ? (text.match(/[^]{1,2000}/gu) ?? []) : text;
}

/** The lines in one group. The CSS has the height of a group. */
export const groupSize = 50;

/*
 * Up to here, all lines are in the page, so the find function of the browser sees them. Measured in Chromium: 5,000 lines
 * need 130 to 180 ms for the first display, and 17 MB. 10,000 lines need 280 ms and 32 MB, and with `wrap` 480 ms. With only the
 * lines near the screen, it is always about 60 ms.
 */
const wholeLines = 5000;
const wholeLetters = 400_000;

export function isWhole(lines: readonly string[]): boolean {
  if (lines.length > wholeLines) return false;
  let letters = 0;
  for (const line of lines) letters += line.length;
  return letters <= wholeLetters;
}

/** The range in the order of the lines, inside the file. Without a line of the file in it, it is nothing. */
export function rangeOf(range: CodeRange | null | undefined, count: number): [number, number] | undefined {
  if (range === null || range === undefined) return undefined;
  const [a, b] = typeof range === 'number' ? [range, range] : range;
  const [first, last] = [
    Math.max(1, Math.floor(Math.min(a, b))),
    Math.min(count, Math.floor(Math.max(a, b))),
  ];
  // Also false for what is no number
  return first <= last ? [first, last] : undefined;
}

export type Change = 'added' | 'removed';

/** What each line is: 0, 1 for an added one, 2 for a removed one. Nothing if there is no change. */
export function changesOf(
  count: number,
  added: readonly CodeRange[] | undefined,
  removed: readonly CodeRange[] | undefined,
): Uint8Array | undefined {
  if (!added?.length && !removed?.length) return undefined;
  const kinds = new Uint8Array(count + 1);
  for (const [value, list] of [added, removed].entries())
    for (const each of list ?? []) {
      const range = rangeOf(each, count);
      if (range) kinds.fill(value + 1, range[0], range[1] + 1);
    }
  return kinds;
}

const wide = /[\t\u1100-\uffff]/;

/** About how many letters wide a line is. A tab is four, and a letter of East Asia two. */
export function cellsOf(text: string): number {
  if (!wide.test(text)) return text.length;
  let cells = 0;
  for (let at = 0; at < text.length; at++) {
    const code = text.charCodeAt(at);
    if (code === 9) cells += 4 - (cells % 4);
    // The two halves of an emoji are one letter.
    else cells += code >= 0x1100 && (code < 0xd800 || code > 0xdfff) ? 2 : 1;
  }
  return cells;
}

/** Lines that a change took away. They are not in the code. */
export interface CodeGone {
  /** The number of the line that is there now. For the end of the file, it is one more than the last line. */
  before: number;
  lines: readonly string[];
}

/** The place in a file for a number. After the last line, it is one more. Not a number is also no place. */
export function placeOf(before: number, count: number): number {
  return Math.max(1, Math.min(count + 1, Math.floor(before)));
}

/** The old lines of each place, in the order of the places. Entries for the same place come after each other. */
export function goneOf(
  gone: readonly CodeGone[] | undefined,
  count: number,
): ReadonlyMap<number, readonly string[]> {
  const places = new Map<number, readonly string[]>();
  for (const { before, lines } of (gone ?? []).toSorted((a, b) => a.before - b.before)) {
    const place = placeOf(before, count);
    // Also false for what is no number
    if (place >= 1 && lines.length > 0) places.set(place, [...(places.get(place) ?? []), ...lines]);
  }
  return places;
}

// --- Heights ---

export interface Heights {
  total: () => number;
  /** Where a line starts. The line after the last one starts at the end. */
  top: (line: number) => number;
  /** The line at a height. */
  at: (top: number) => number;
  /** The measured height of a line. True if it was different. */
  set: (line: number, height: number) => boolean;
}

export function evenHeights(count: number, height: number): Heights {
  return {
    total: () => count * height,
    top: (line) => (line - 1) * height,
    at: (top) => Math.max(1, Math.min(count, Math.floor(top / height) + 1)),
    set: () => false,
  };
}

/** Each line has its own height. A change and a question need only some steps, also with very many lines. */
export function ownHeights(count: number, estimate: (line: number) => number): Heights {
  // A Fenwick tree: each place has the sum of a part whose size is a power of two.
  const values = new Float64Array(count + 1);
  const sums = new Float64Array(count + 1);
  for (let line = 1; line <= count; line++) {
    const value = estimate(line);
    values[line] = value;
    sums[line] = (sums[line] ?? 0) + value;
    const next = line + (line & -line);
    if (next <= count) sums[next] = (sums[next] ?? 0) + (sums[line] ?? 0);
  }
  const top = (line: number): number => {
    let sum = 0;
    for (let at = Math.min(line - 1, count); at > 0; at -= at & -at) sum += sums[at] ?? 0;
    return sum;
  };
  return {
    total: () => top(count + 1),
    top,
    at: (height) => {
      let [line, rest] = [0, height];
      for (let step = 2 ** Math.floor(Math.log2(Math.max(1, count))); step >= 1; step /= 2) {
        const sum = sums[line + step];
        if (sum === undefined || sum > rest) continue;
        line += step;
        rest -= sum;
      }
      return Math.max(1, Math.min(count, line + 1));
    },
    set: (line, height) => {
      const more = height - (values[line] ?? 0);
      // Less than a pixel of the screen is only a rounding.
      if (Math.abs(more) < 0.1) return false;
      values[line] = height;
      for (let at = line; at <= count; at += at & -at) sums[at] = (sums[at] ?? 0) + more;
      return true;
    },
  };
}

/** The number of rows of a line that wraps. The next rows start `indent` letters farther in. */
export function rowsOf(cells: number, columns: number, indent: number): number {
  const rest = cells - columns - indent;
  return rest <= 0 ? 1 : 1 + Math.ceil(rest / Math.max(1, columns));
}

// --- The HTML of a line ---

const kinds: Record<string, CodeKind> = {
  comment: 'comment',
  quote: 'comment',
  meta: 'comment',
  prolog: 'comment',
  doctype: 'comment',
  keyword: 'keyword',
  literal: 'keyword',
  boolean: 'keyword',
  atrule: 'keyword',
  'selector-tag': 'keyword',
  string: 'string',
  regexp: 'string',
  regex: 'string',
  char: 'string',
  url: 'string',
  'attr-value': 'string',
  number: 'number',
  symbol: 'number',
  constant: 'number',
  name: 'name',
  title: 'name',
  type: 'name',
  built_in: 'name',
  builtin: 'name',
  function: 'name',
  'class-name': 'name',
  tag: 'name',
  attr: 'name',
  attribute: 'name',
  property: 'name',
  'attr-name': 'name',
  heading: 'heading',
  section: 'heading',
  added: 'added',
  addition: 'added',
  inserted: 'added',
  removed: 'removed',
  deletion: 'removed',
  deleted: 'removed',
};
const signs: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };

/** A `span` with a class or a style, its end, a sign such as `&lt;`, or a text. Nothing else can be in a line. */
const part =
  /<span(?: (class|style)="([^"<>]*)")?>|<\/span>|&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]{2,4});|([^<&]+)/giy;

/**
 * Reads the HTML that a highlighter made of one line. It becomes tokens and never comes into the page as HTML. If there
 * is something else in it than colors, or its text is not the text of the line, there is no result.
 */
export function readHtml(html: string, text: string): readonly CodeToken[] | undefined {
  const tokens: CodeToken[] = [];
  const open: (CodeKind | undefined)[] = [];
  let read = '';
  part.lastIndex = 0;
  while (part.lastIndex < html.length) {
    const found = part.exec(html);
    if (!found) return undefined;
    const [all, name, value = '', sign, plain] = found;
    if (all === '</span>') {
      if (open.length === 0) return undefined;
      open.pop();
    } else if (sign === undefined && plain === undefined)
      open.push((name === 'class' ? kindOf(value) : undefined) ?? open.at(-1));
    else {
      const letters = plain ?? letterOf(sign ?? '');
      if (letters === undefined) return undefined;
      const kind = open.at(-1);
      const last = tokens.at(-1);
      if (last && last.kind === kind) last.text += letters;
      else tokens.push(kind ? { text: letters, kind } : { text: letters });
      read += letters;
    }
  }
  return open.length === 0 && read === text ? tokens : undefined;
}

function letterOf(sign: string): string | undefined {
  if (!sign.startsWith('#')) return signs[sign];
  const code = /^#x/i.test(sign) ? Number.parseInt(sign.slice(2), 16) : Number(sign.slice(1));
  return code <= 0x10_ffff ? String.fromCodePoint(code) : undefined;
}

/** The kind of a class such as `hljs-keyword` or `token keyword`. */
function kindOf(names: string): CodeKind | undefined {
  for (const name of names.split(' ')) {
    const own = name.replace(/^hljs-/, '');
    if (Object.hasOwn(kinds, own)) return kinds[own];
  }
  return undefined;
}

// --- Marks ---

/** A place in a line that a search found. */
export interface CodeMark {
  /** The number of the line, from one. */
  line: number;
  /** The first letter, from zero, as in `text.slice(from, to)`. */
  from: number;
  /** The letter after the last one. */
  to: number;
}

export type Piece = CodeToken & { mark?: 'found' | 'current' };

/** Cuts the tokens at the marks, for a browser without the CSS Custom Highlight. */
export function cutMarks(
  tokens: readonly CodeToken[],
  marks: readonly CodeMark[],
  current: CodeMark | undefined,
): Piece[] {
  const pieces: Piece[] = [];
  let start = 0;
  for (const token of tokens) {
    const end = start + token.text.length;
    const cuts = new Set([start, end]);
    for (const { from, to } of marks) for (const at of [from, to]) if (at > start && at < end) cuts.add(at);
    const places = [...cuts].toSorted((a, b) => a - b);
    for (const [index, from] of places.slice(0, -1).entries()) {
      const to = places[index + 1] ?? end;
      const mark = marks.findLast((each) => each.from <= from && each.to >= to);
      const text = token.text.slice(from - start, to - start);
      pieces.push({ ...token, text, ...(mark && { mark: mark === current ? 'current' : 'found' }) });
    }
    start = end;
  }
  return pieces;
}
