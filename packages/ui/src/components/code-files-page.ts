// What of the files is in the page, and how high the rest is. Only data: nothing here knows the page.
import {
  linesIn,
  rowsIn,
  findLine,
  sliceAt,
  type CodePiece,
  type FilePlan,
  type Line,
  type Section,
  type Slice,
} from './code-files-plan.ts';
import { cellsOf, longestLine, rowsOf, type CodeRange } from './code-lines.ts';
import type { DiffSide } from './diff-lines.ts';
import type { NearReader } from './near-view.ts';

/** The first and the last line of something, by their places in the file. */
export type Span = readonly [first: number, last: number];

const smallLimit = 400;
/** Below this width in pixels, lines break if the application does not say anything. */
export const narrow = 768;
/** Below this one, a line has one number. */
export const phone = 416;
/** Up to this one, the labels of a file in a sheet have a line of their own. */
export const narrowHead = 560;
/** With fewer letters in the width, the controls of a file in a sheet have a line of their own. */
export const tight = 30;
/** From this width of the view, the old and the new lines have room beside each other. */
export const wide = 1100;

// --- The size of the letters ---

export interface Size {
  width: number;
  /** The width of a letter. */
  letter: number;
  /** The width of the view, with its edges and its bar. */
  view: number;
}
/** Until the first view was in a page. The server has the same numbers. */
export const unknownSize: Size = { width: 900, letter: 7.8, view: 900 };

const cellsKnown = new WeakMap<readonly Slice[], number>();
/** The letters of the longest line. */
export function mostCells({ slices }: FilePlan): number {
  const known = cellsKnown.get(slices);
  if (known !== undefined) return known;
  let most = 0;
  for (const { source, from, to } of slices)
    for (let at = from; at < to; at += 1) {
      const text = source.text(at);
      // Only a line that can be the longest one needs a look at its letters.
      if (text.length * 4 > most) most = Math.max(most, Math.min(longestLine, cellsOf(text)));
    }
  cellsKnown.set(slices, most);
  return most;
}

/** How many letters a row has. The numbers are the ones of the CSS. */
export function columnsOf(
  { digits, isCode, two }: FilePlan,
  { width, letter }: Pick<Size, 'width' | 'letter'>,
  isSheet: boolean,
): number {
  const number = Math.max(2, Math.min(digits, 7)) * letter;
  const side = isCode
    ? number + 26
    : isSheet
      ? number + 18 + 26
      : two || width < phone
        ? number + 12 + 28
        : (number + 12) * 2 + 8 + 28;
  return Math.max(1, Math.floor(((two ? width / 2 : width) - 2 - side - 12) / letter));
}

/** How many rows of the screen each row of a slice needs, if its lines break. */
function breaksIn(
  piece: Slice,
  file: FilePlan,
  size: Pick<Size, 'width' | 'letter'>,
  isSheet: boolean,
): number[] {
  // The next rows of a line start farther in.
  const columns = Math.max(1, columnsOf(file, size, isSheet) - 4);
  const countOf = (at: number): number => {
    if (at < 0) return 1;
    const text = piece.source.text(piece.from + at);
    return text.length * 4 <= columns ? 1 : rowsOf(Math.min(longestLine, cellsOf(text)), columns, 4);
  };
  return (
    rowsIn(piece)?.map((pair) => Math.max(...pair.map(countOf))) ??
    Array.from({ length: piece.to - piece.from }, (_, at) => countOf(at))
  );
}

/**
 * The row of a slice at a distance from its start, and where this row starts, while the slice had this height and this width. The
 * page has a different layout already, so this only calculates. `line` is the height of one line.
 */
export function rowAt(
  piece: Slice,
  file: FilePlan,
  { inside, height, width }: Pick<NearReader, 'inside' | 'height' | 'width'>,
  { letter, line, isSheet }: { letter: number; line: number; isSheet: boolean },
): { row: number; top: number } {
  const counts = breaksIn(piece, file, { width, letter }, isSheet);
  const sum = counts.reduce((all, count) => all + count, 0);
  // The last slice of a file has the space below the file too.
  const real = Math.round((height - (piece === file.slices.at(-1) ? (isSheet ? 4 : 24) : 0)) / line);
  // A file that scrolled to the side had one row for each line.
  const isBroken = Math.abs(real - sum) <= Math.abs(real - counts.length);
  // The words of a line can need more rows than its letters.
  const unit = isBroken ? (line * real) / sum : line;
  let top = 0;
  for (const [row, count] of counts.entries()) {
    const next = top + unit * (isBroken ? count : 1);
    if (next > inside + 1 || row === counts.length - 1) return { row, top };
    top = next;
  }
  return { row: 0, top: 0 };
}

/** The height that a piece can have. The numbers are the ones of the CSS. */
export function guessHeight(
  piece: CodePiece,
  file: FilePlan | undefined,
  size: Pick<Size, 'width' | 'letter'>,
  { breaks, isSheet }: { breaks: boolean; isSheet: boolean },
): number {
  if (piece.kind === 'room') return piece.height;
  const row = file?.isCode ? 22 : 21;
  if (piece.kind === 'head') {
    const head = isSheet ? (size.width < phone ? 48 : 32) : 60;
    return piece.folded ? head : head + (isSheet ? 4 : 6);
  }
  if (piece.kind === 'group') return (piece.group.title ? 32 : 0) + (piece.group.content ? 60 : 0);
  if (piece.kind === 'bar') return 28;
  if (piece.kind === 'reverted') return file?.isCode ? 28 : 32;
  if (piece.kind === 'gone') return (piece.open ? piece.to - piece.from : piece.last ? 1 : 0) * row;
  if (piece.kind !== 'lines') return piece.kind === 'place' ? 80 : 45;
  if (!file || (!breaks && !file.two)) return (piece.to - piece.from) * row;
  return breaksIn(piece, file, size, isSheet).reduce((all, count) => all + count, 0) * row;
}

export const hasLine = (piece: CodePiece, file: string, at: number): piece is Slice =>
  piece.kind === 'lines' && piece.file === file && at >= piece.at && at < piece.at + piece.to - piece.from;

/** So many lines fill each view. */
const enough = 400;

/** The files that fill the first picture. */
export function firstFiles(sections: readonly Section[]): readonly Section[] {
  let lines = 0;
  const first: Section[] = [];
  for (const section of sections) {
    const end = section.files.findIndex(({ hunks, code }) => {
      // Each file has a head too.
      lines += 3 + (hunks?.reduce((sum, hunk) => sum + hunk.lines.length, 0) ?? code?.length ?? 0);
      return lines > enough;
    });
    first.push(end < 0 ? section : { ...section, files: section.files.slice(0, end + 1) });
    if (end >= 0) break;
  }
  return first;
}

/** How many lines a small view shows. */
export const isTooLong = (lines: number): boolean => lines > smallLimit;

/** The first lines of a text, and all places in it: nobody may lose what they write. */
export function firstLines(pieces: readonly CodePiece[]): readonly CodePiece[] {
  let [lines, end] = [0, 0];
  for (const [at, piece] of pieces.entries()) {
    if (piece.kind === 'place') end = at + 1;
    if (piece.kind !== 'lines' || lines >= smallLimit) continue;
    lines += piece.to - piece.from;
    end = at + 1;
  }
  return pieces.slice(0, end);
}

export const sliceLength = (file: FilePlan | undefined): number => {
  const slice = file?.slices.at(-1);
  return slice ? slice.to - slice.from : 0;
};

export function lineAt({ slices }: FilePlan, at: number): Line | undefined {
  const slice = sliceAt(slices, at);
  return slice && linesIn(slice)[at - slice.at];
}

/** The places of a line or a range in the file. */
export function spanOf(file: FilePlan, lines: CodeRange, side: DiffSide = 'new'): Span | undefined {
  const [one, two] = typeof lines === 'number' ? [lines, lines] : [Math.min(...lines), Math.max(...lines)];
  const from = findLine(file, { side, line: one });
  if (from === undefined) return undefined;
  return [from, findLine(file, { side, line: two }) ?? from];
}

// --- The pieces of each file ---

/** What a person uses now. It stays in the page, also if it is far away. */
export interface Used {
  /** The piece with the focus, or an empty text. */
  focus: string;
  /** The names of the pieces with the two ends of the selection, with `between` between them. */
  selection: string;
  /** The places with the focus or with typed words. */
  places: ReadonlySet<string>;
}
/** No name has it. */
export const between = '\0';

export const noUse: Used = { focus: '', selection: '', places: new Set() };
export const sameUse = (one: Used, two: Used): boolean =>
  one.focus === two.focus &&
  one.selection === two.selection &&
  one.places.size === two.places.size &&
  [...two.places].every((key) => one.places.has(key));

export interface PagePart {
  /** The `id` of the file, or the name of a group. */
  file: string;
  pieces: CodePiece[];
  away: ReadonlySet<string>;
  hasHead: boolean;
  isAway: boolean;
  cutStart: boolean;
  cutEnd: boolean;
  isLast: boolean;
}

/** What is in the page, by file. */
export function partsOf(items: readonly CodePiece[], first: number, end: number, used: Used): PagePart[] {
  const keys = new Set([used.focus, ...used.selection.split(between), ...used.places].filter(Boolean));
  const isUsed = keys.size > 0;
  const parts: PagePart[] = [];
  let away = new Set<string>();
  const add = (at: number): void => {
    const piece = items[at];
    if (!piece) return;
    const isOut = at < first || at >= end;
    if (isOut && !keys.has(piece.key)) return;
    let part = parts.at(-1);
    if (part?.file !== piece.file) {
      away = new Set();
      part = {
        file: piece.file,
        pieces: [],
        away,
        hasHead: false,
        isAway: true,
        cutStart: false,
        cutEnd: false,
        isLast: piece.file === items.at(-1)?.file,
      };
      parts.push(part);
    }
    if (isOut) away.add(piece.key);
    else {
      const before = items[at - 1];
      if (part.isAway) part.cutStart = before?.file === piece.file && before.kind !== 'head';
      part.isAway = false;
      if (piece.kind === 'head') part.hasHead = true;
      part.cutEnd = at + 1 === end && items[end]?.file === piece.file;
    }
    part.pieces.push(piece);
  };
  if (isUsed) for (let at = 0; at < items.length; at += 1) add(at);
  else for (let at = first; at < end; at += 1) add(at);
  return parts;
}
