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

// --- Rows on the screen ---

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

// --- One line in pieces ---

/** A part of a line, from its first letter to the one after the last. */
export type Part = readonly [from: number, to: number];

export interface Piece {
  token: CodeToken;
  /** The word is not in the line that it is compared with. */
  changed: boolean;
  mark: 'found' | 'current' | undefined;
}

/** Cuts the tokens where a changed word or a found text starts and ends. */
export function cutPieces(
  tokens: readonly CodeToken[],
  changed: readonly Part[],
  found: readonly Part[],
  current: Part | undefined,
): Piece[] {
  const pieces: Piece[] = [];
  const has = (list: readonly Part[], from: number, to: number): boolean =>
    list.some(([first, last]) => first <= from && last >= to);
  let start = 0;
  for (const token of tokens) {
    const end = start + token.text.length;
    const cuts = new Set([start, end]);
    for (const at of [...changed, ...found].flat()) if (at > start && at < end) cuts.add(at);
    const places = [...cuts].toSorted((a, b) => a - b);
    for (const [index, from] of places.slice(0, -1).entries()) {
      const to = places[index + 1] ?? end;
      const isCurrent = current !== undefined && current[0] <= from && current[1] >= to;
      pieces.push({
        token: { ...token, text: token.text.slice(from - start, to - start) },
        changed: has(changed, from, to),
        mark: isCurrent ? 'current' : has(found, from, to) ? 'found' : undefined,
      });
    }
    start = end;
  }
  return pieces;
}
