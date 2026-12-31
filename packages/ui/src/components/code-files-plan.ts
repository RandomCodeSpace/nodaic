// All files of a view as one flat list of pieces: heads, slices of lines, bars and notes. Only data: nothing here knows the page.
//
// A person looks at the list while its files change. So a slice that has the same lines as before stays the same object, also
// if lines came above it, and nothing in it draws again. A slice knows only where its lines are: a line gets an object when it
// draws, because a page can have 400 files with 30,000 lines.
import type { ReactNode } from 'react';
import { changesOf, goneOf, linesOf, type CodeGone, type CodeRange } from './code-lines.ts';
import { codeSource, countsOf, hunkSource, type DiffPlace, type Source } from './diff-lines.ts';
import type { DiffHunk, DiffStatus } from './diff-parse.ts';
import type { Tone } from './tone.ts';

interface FileFacts {
  /** The path of the file. Each path is there one time. */
  path: string;
  /** The path before, if the file has a new name. */
  oldPath?: string | undefined;
  status?: DiffStatus | undefined;
  /** The number of added lines. Without it, the view counts them in the hunks. */
  added?: number | undefined;
  /** The number of removed lines. */
  removed?: number | undefined;
  /** The person read it already, so it starts folded. */
  viewed?: boolean | undefined;
}

/** The changed lines, from `parseDiff` or your own. Keep the same array while they are the same. */
interface ChangedLines {
  hunks: readonly DiffHunk[];
  code?: never;
}

/** A complete file. Keep the same text or array while it is the same. */
interface CompleteLines {
  code: string | readonly string[];
  hunks?: never;
  /** Lines with a plus sign and the color of an added line. */
  addedLines?: readonly CodeRange[] | undefined;
  /** Lines of `code` with a minus sign and the color of a removed line, for example in a file that a change deletes. */
  removedLines?: readonly CodeRange[] | undefined;
  /** Lines that are not in `code` any more. A small button stands at their place, and a press shows them there. */
  gone?: readonly CodeGone[] | undefined;
}

interface NoLines {
  hunks?: undefined;
  code?: undefined;
}

export type CodeFile = FileFacts &
  (
    | ((ChangedLines | CompleteLines) & { state?: 'ready' | undefined; message?: never })
    /** `cut`: these are only the first lines. `failed`: a new load did not work, and these are the last lines. */
    | ((ChangedLines | CompleteLines) & { state: 'cut' | 'failed'; message?: ReactNode })
    | ((ChangedLines | CompleteLines) & { state: 'loading'; message?: never })
    /** `waiting`: `onNeedLines` asks for the lines when the file comes near. */
    | (NoLines & { state: 'waiting' | 'loading'; message?: never })
    | (NoLines & {
        /** `large`: a button asks `onNeedLines` for the lines. */
        state: 'large' | 'failed' | 'binary' | 'unchanged' | 'whitespace';
        /** A text in the place of the normal one. */
        message?: ReactNode;
      })
  );

export type CodeFileState = NonNullable<CodeFile['state']>;

/** Some lines of a file, from `from` to this one. Without `from`, it is one line. */
export interface CodeLines extends DiffPlace {
  path: string;
  from?: DiffPlace | undefined;
}

/**
 * Something of the application below a line, for example a remark. With `line: 0` it has no line any more, and it stands at the
 * start of its file.
 */
export interface CodePlace extends CodeLines {
  id: string;
}

/** Lines with a color of their own, for example the ones of a script that delete a file. */
export interface CodeMark extends CodeLines {
  tone: Tone;
  /** What the color says, for a screen reader. */
  label?: string | undefined;
}

/** A part of a file that the person took back. The application takes its hunk out of the file, and a line stands there. */
export interface CodeReverted {
  id: string;
  path: string;
  /** Where the hunk started in the old file: its `oldStart`. The old file does not change, so the place stays correct. */
  line: number;
  added: number;
  removed: number;
}

/** A mark as places in the file */
export interface MarkSpan {
  from: number;
  to: number;
  tone: Tone;
  label: string | undefined;
}

/** 10 to 50 lines cost the same in a scroll, and one line for each piece a third more. */
export const sliceSize = 20;

/** Some lines, one below the other. */
export interface Slice {
  kind: 'lines';
  key: string;
  path: string;
  source: Source;
  from: number;
  to: number;
  /** The place of its first line in all lines of the file. */
  at: number;
  /** The numbers that its first line has or would have. */
  old: number;
  new: number;
  /** The line has room for the button of the lines that are gone before it. */
  short: boolean;
}

/** The start of a hunk. */
export interface BarPiece {
  kind: 'bar';
  key: string;
  path: string;
  /** Its place in the hunks of the file. */
  hunk: number;
  title: string;
  old: number;
  new: number;
  oldEnd: number;
  newEnd: number;
  /** The unchanged lines before it. */
  before: number;
}

export type NoteKind =
  | 'waiting'
  | 'large'
  | 'failed'
  | 'cut'
  | 'cut end'
  | 'binary'
  | 'unchanged'
  | 'whitespace'
  | 'empty';

export type CodePiece =
  | { kind: 'head'; key: string; path: string; folded: boolean }
  | Slice
  | BarPiece
  /** `spot`: the line that is there now. `last`: it is after the last line. */
  | {
      kind: 'gone';
      key: string;
      path: string;
      spot: number;
      lines: readonly string[];
      open: boolean;
      last: boolean;
      /** What the line below it is, for the color behind the button. */
      ground: Line['kind'];
    }
  | { kind: 'note'; key: string; path: string; note: NoteKind }
  | { kind: 'place'; key: string; path: string; place: CodePlace; lost: boolean }
  | { kind: 'reverted'; key: string; path: string; reverted: CodeReverted }
  /** An empty place at the end, so that a head can stay at the start of the view. */
  | { kind: 'room'; key: string; path: string; height: number };

/** A file with its lines in their order. */
export interface FilePlan {
  file: CodeFile;
  /** All lines, also if the file is folded. */
  slices: readonly Slice[];
  bars: readonly BarPiece[];
  added: number;
  removed: number;
  /** The digits of the largest number. */
  digits: number;
  isCode: boolean;
}

const isIn = (slice: Slice, at: number): boolean => at >= slice.at && at < slice.at + slice.to - slice.from;

/** The slice of a line, by its place in the file. */
export function sliceAt(slices: readonly Slice[], at: number): Slice | undefined {
  let [low, high] = [0, slices.length - 1];
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if ((slices[middle]?.at ?? Infinity) <= at) low = middle;
    else high = middle - 1;
  }
  const found = slices[low];
  return found && isIn(found, at) ? found : undefined;
}

export interface Line {
  kind: ReturnType<Source['kind']>;
  text: string;
  /** Its number in the old file, or 0. */
  old: number;
  /** Its number in the new file, or 0. */
  new: number;
}

/** The lines of a slice, with their numbers. */
export function linesIn({ source, from, to, old, new: fresh }: Slice): Line[] {
  const lines: Line[] = [];
  let [before, after] = [old, fresh];
  for (let at = from; at < to; at += 1) {
    const [one, two] = countsOf(source, at);
    lines.push({
      kind: source.kind(at),
      text: source.text(at),
      old: one ? before : 0,
      new: two ? after : 0,
    });
    before += one;
    after += two;
  }
  return lines;
}

export const placeOfLine = (line: Line | undefined): DiffPlace | undefined =>
  line?.new ? { side: 'new', line: line.new } : line?.old ? { side: 'old', line: line.old } : undefined;

/** The place of a line in all lines of the file. */
export function findLine({ slices }: FilePlan, { side, line }: DiffPlace): number | undefined {
  // Inside, a line that is not on this side has the number 0.
  if (line < 1) return undefined;
  // The slices are in the order of both numbers. The last one that starts at the line or before it can have it.
  let [low, high] = [0, slices.length - 1];
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if ((slices[middle]?.[side] ?? Infinity) <= line) low = middle;
    else high = middle - 1;
  }
  // A slice without a line of this side has the same number as the next one.
  for (let index = low; index >= 0; index -= 1) {
    const slice = slices[index];
    if (!slice) break;
    const own = linesIn(slice).findIndex((each) => each[side] === line);
    if (own >= 0) return slice.at + own;
    if (slice[side] < line) break;
  }
  return undefined;
}

// --- The slices of one file ---

const sameLine = (one: Source, at: number, two: Source, other: number): boolean =>
  one.kind(at) === two.kind(other) && one.text(at) === two.text(other);

/** What the slices of a source start with. */
interface Start {
  source: Source;
  old: number;
  new: number;
}

/**
 * Cuts the lines into slices. Where some lines are equal to a slice of the last list, this slice comes back, wherever it is
 * now. So the new lines of a file make only their own slices new.
 */
export function cutSlices(
  path: string,
  sources: readonly Start[],
  last: readonly Slice[],
  newKey: () => string,
): Slice[] {
  const slices: Slice[] = [];
  /** The slice of the last list that each one was. */
  const was: (number | undefined)[] = [];
  const byStart = new Map<string, number[]>();
  for (const [index, { source, from }] of last.entries()) {
    const text = source.text(from);
    const own = byStart.get(text);
    if (own) own.push(index);
    else byStart.set(text, [index]);
  }
  let used = -1;
  let above = 0;
  for (const { source, old: firstOld, new: firstNew } of sources) {
    const { count } = source;
    let [old, fresh, start, startOld, startNew] = [firstOld, firstNew, 0, firstOld, firstNew];
    const add = (to: number): void => {
      if (to === start) return;
      slices.push({
        kind: 'lines',
        key: '',
        path,
        source,
        from: start,
        to,
        at: above + start,
        old: startOld,
        new: startNew,
        short: false,
      });
      was.push(undefined);
      [start, startOld, startNew] = [to, old, fresh];
    };
    const matching = (at: number): number | undefined => {
      if (byStart.size === 0) return undefined;
      const list = byStart.get(source.text(at));
      if (!list) return undefined;
      while ((list[0] ?? Infinity) <= used) list.shift();
      // A line such as "}" starts many slices.
      return list.slice(0, 3).find((index) => {
        const own = last[index];
        if (!own || at + own.to - own.from > count) return false;
        for (let line = own.from; line < own.to; line += 1)
          if (!sameLine(own.source, line, source, at + line - own.from)) return false;
        return true;
      });
    };
    const step = (at: number): void => {
      const kind = source.kind(at);
      // It runs for each line of all files, so it makes no object.
      if (source.isCode || kind === 'context' || kind === 'removed') old += 1;
      if (source.isCode || kind === 'context' || kind === 'added') fresh += 1;
    };
    let at = 0;
    while (at < count) {
      const index = matching(at);
      const own = index === undefined ? undefined : last[index];
      if (own && index !== undefined) {
        add(at);
        used = index;
        for (const end = at + own.to - own.from; at < end; at += 1) step(at);
        add(at);
        was[was.length - 1] = index;
      } else {
        step(at);
        at += 1;
        if (at - start === sliceSize) add(at);
      }
    }
    add(count);
    above += count;
  }
  // A slice with some new lines keeps its name, so its element stays.
  let before = -1;
  for (const [index, slice] of slices.entries()) {
    let old = was[index];
    if (old === undefined && last.length > 0) {
      const next = was.slice(index).find((each) => each !== undefined) ?? last.length;
      if (before + 1 < next) old = before + 1;
    }
    if (old !== undefined) before = old;
    slice.key = last[old ?? -1]?.key ?? newKey();
    const same = was[index] === undefined ? undefined : last[was[index]];
    if (same && sameSlice(same, slice)) slices[index] = same;
  }
  return slices;
}

function sameSlice(one: Slice, two: Slice): boolean {
  if (one.at !== two.at || one.old !== two.old || one.new !== two.new) return false;
  if (one.source === two.source) return one.from === two.from;
  // The words that changed come from a different line, and that can be in a different slice.
  for (let line = 0; line < one.to - one.from; line += 1)
    if (one.source.other(one.from + line) !== two.source.other(two.from + line)) return false;
  return true;
}

function planFile(file: CodeFile, last: FilePlan | undefined, newKey: () => string): FilePlan {
  const { path, hunks, code } = file;
  const facts = { file, bars: [], added: file.added ?? 0, removed: file.removed ?? 0, digits: 1 };
  if (code !== undefined) {
    const lines = linesOf(code);
    const source = codeSource(lines, changesOf(lines.length, file.addedLines, file.removedLines));
    const slices = cutSlices(path, [{ source, old: 1, new: 1 }], last?.slices ?? [], newKey);
    return { ...facts, slices, digits: String(lines.length).length, isCode: true };
  }
  const bars: BarPiece[] = [];
  let [added, removed, largest, oldEnd] = [0, 0, 1, 0];
  for (const [index, hunk] of (hunks ?? []).entries()) {
    let [plus, minus, plain] = [0, 0, 0];
    for (const { kind } of hunk.lines)
      if (kind === 'added') plus += 1;
      else if (kind === 'removed') minus += 1;
      else if (kind === 'context') plain += 1;
    const [old, fresh] = [hunk.oldStart, hunk.newStart];
    const before = Math.max(0, old - oldEnd - 1);
    oldEnd = old + minus + plain - 1;
    const newEnd = fresh + plus + plain - 1;
    // The old file does not change, so this names the same part also when a part before it goes away.
    const key = barKey(path, old, oldEnd < old);
    bars.push({
      kind: 'bar',
      key,
      path,
      hunk: index,
      title: hunk.title ?? '',
      old,
      new: fresh,
      oldEnd,
      newEnd,
      before,
    });
    added += plus;
    removed += minus;
    largest = Math.max(largest, oldEnd, newEnd);
  }
  const starts = (hunks ?? []).map((hunk) => ({
    source: hunkSource(hunk),
    old: hunk.oldStart,
    new: hunk.newStart,
  }));
  return {
    file,
    slices: cutSlices(path, starts, last?.slices ?? [], newKey),
    bars,
    added: file.added ?? added,
    removed: file.removed ?? removed,
    digits: String(largest).length,
    isCode: false,
  };
}

// --- All files ---

/** What else decides what the list has. */
export interface PlanInput {
  files: readonly CodeFile[];
  /** The files that the person folded or opened. It is always the opposite of the start. */
  folds: ReadonlySet<string>;
  /** The places with old lines that are open: the path and the line. */
  open: ReadonlySet<string>;
  places: readonly CodePlace[];
  /** The parts that the person took back. */
  reverted: readonly CodeReverted[];
  /** The keys of the places that somebody writes in. They stay below the head of a folded file. */
  written: ReadonlySet<string>;
  heads: boolean;
  /** Each hunk has a bar, because there is something to do in it. */
  bars: boolean;
}

export interface CodePlan {
  pieces: readonly CodePiece[];
  files: ReadonlyMap<string, FilePlan>;
}

export const goneKey = (path: string, spot: number): string => `${path}\ngone ${String(spot)}`;
/** A hunk without an old line can start at the same line as the next one. */
const barKey = (path: string, old: number, isEmpty = false): string =>
  `${path}\nbar ${String(old)}${isEmpty ? ' empty' : ''}`;
export const placeKey = ({ id }: Pick<CodePlace, 'id'>): string => `place\n${id}`;
/** A new answer to "did the person read it?" ends what they folded or opened. */
export const foldKey = ({ path, viewed = false }: CodeFile): string => `${path}\n${String(viewed)}`;

const noPieces: readonly CodePiece[] = [];

export function codePlanner(): (input: PlanInput) => CodePlan {
  let files = new Map<string, FilePlan>();
  let done = new Map<string, { state: readonly unknown[]; pieces: readonly CodePiece[] }>();
  let count = 0;
  const newKey = (): string => `lines ${String((count += 1))}`;
  return ({ files: given, folds, open, places, reverted, written, heads, bars }) => {
    const nextFiles = new Map<string, FilePlan>();
    const nextDone: typeof done = new Map();
    const byPath = new Map<string, CodePlace[]>();
    for (const place of places) byPath.set(place.path, [...(byPath.get(place.path) ?? []), place]);
    const pieces: CodePiece[] = [];
    for (const file of given) {
      const { path } = file;
      if (nextFiles.has(path)) continue;
      const last = files.get(path);
      const plan = last && sameFile(last.file, file) ? last : planFile(file, last, newKey);
      nextFiles.set(path, plan);
      const folded = heads && folds.has(foldKey(file)) !== (file.viewed ?? false);
      const all = byPath.get(path) ?? [];
      const own = folded ? all.filter((place) => written.has(placeKey(place))) : all;
      const isOpen = open.size === 0 ? [] : [...open].filter((key) => key.startsWith(`${path}\n`));
      const back = folded ? [] : reverted.filter((each) => each.path === path);
      const state = [plan, folded, heads, bars, isOpen.join('\n'), ...own.flatMap(factsOf), ...back];
      const before = done.get(path);
      const mine =
        before && sameList(before.state, state)
          ? before.pieces
          : keepPieces(
              before?.pieces ?? noPieces,
              piecesOf(plan, folded, heads, bars, open, own, back, before?.pieces ?? noPieces),
            );
      nextDone.set(path, { state, pieces: mine });
      for (const piece of mine) pieces.push(piece);
    }
    files = nextFiles;
    done = nextDone;
    return { pieces, files };
  };
}

const factsOf = ({ id, side, line }: CodePlace): readonly unknown[] => [id, side, line];
const sameList = (one: readonly unknown[], two: readonly unknown[]): boolean =>
  one.length === two.length && one.every((value, at) => value === two[at]);
const sameFields = (one: object, two: object): boolean =>
  sameList(Object.keys(one), Object.keys(two)) && sameList(Object.values(one), Object.values(two));

function sameFile(one: CodeFile, two: CodeFile): boolean {
  return one === two || sameFields(one, two);
}

/** The pieces of the last list that are the same stay the same objects. */
function keepPieces(last: readonly CodePiece[], next: readonly CodePiece[]): readonly CodePiece[] {
  const known = new Map(last.map((piece) => [piece.key, piece]));
  return next.map((piece) => {
    const old = known.get(piece.key);
    return old && sameFields(old, piece) ? old : piece;
  });
}

/** Something that stands between two lines. */
interface Cut {
  at: number;
  piece: CodePiece;
  /** The line after it needs room at its end. */
  short: boolean;
}

function piecesOf(
  plan: FilePlan,
  folded: boolean,
  heads: boolean,
  bars: boolean,
  open: ReadonlySet<string>,
  places: readonly CodePlace[],
  reverted: readonly CodeReverted[],
  lastPieces: readonly CodePiece[],
): CodePiece[] {
  const { file, slices } = plan;
  const { path, state = 'ready' } = file;
  const pieces: CodePiece[] = [];
  if (heads) pieces.push({ kind: 'head', key: path, path, folded });
  const note = (kind: NoteKind): void => {
    pieces.push({ kind: 'note', key: `${path}\n${kind}`, path, note: kind });
  };
  const total = slices.reduce((sum, { from, to }) => sum + to - from, 0);
  const gone = plan.isCode
    ? goneOf('gone' in file ? file.gone : undefined, total)
    : new Map<number, readonly string[]>();
  const hasLines = total > 0 || gone.size > 0;
  const isEmpty = !hasLines && (file.hunks !== undefined || file.code !== undefined);

  const cuts: Cut[] = [];
  const lost: CodePiece[] = [];
  for (const place of places) {
    const at = findLine(plan, place);
    const piece: CodePiece = {
      kind: 'place',
      key: placeKey(place),
      path,
      place,
      // Nobody knows the lines yet, so nobody can say that one went away.
      lost: at === undefined && !(total === 0 && (state === 'loading' || state === 'waiting')),
    };
    if (at === undefined) lost.push(piece);
    else cuts.push({ at: at + 1, piece, short: false });
  }
  if (folded) {
    cuts.sort((one, two) => one.at - two.at);
    return [...pieces, ...lost, ...cuts.map(({ piece }) => piece)];
  }
  for (const [spot, lines] of gone) {
    const key = goneKey(path, spot);
    const last = spot > total;
    const ground = last ? 'context' : (slices[0]?.source.kind(spot - 1) ?? 'context');
    const piece: CodePiece = { kind: 'gone', key, path, spot, lines, open: open.has(key), last, ground };
    cuts.push({ at: spot - 1, piece, short: !last });
  }
  cuts.sort((one, two) => one.at - two.at || Number(one.short) - Number(two.short));

  if (state === 'failed') note('failed');
  if (state === 'cut') note('cut');
  pieces.push(...lost);
  if ((state === 'waiting' || state === 'loading') && !hasLines && !isEmpty) note('waiting');
  if (state === 'large' || state === 'binary' || state === 'unchanged' || state === 'whitespace') note(state);
  if (isEmpty && reverted.length === 0 && state !== 'cut' && state !== 'failed')
    note(plan.isCode ? 'empty' : 'unchanged');

  const back = reverted.toSorted((one, two) => one.line - two.line);
  /** The parts that were before this line of the old file. */
  const addReverted = (before: number): void => {
    for (let one = back[0]; one && one.line <= before; one = back[0]) {
      back.shift();
      // It has the name of the bar that was there. So the list holds this place, and nothing moves for the reader.
      const names = [barKey(path, one.line), barKey(path, one.line, true)] as const;
      const own = names.find((name) => lastPieces.some(({ key }) => key === name)) ?? names[0];
      const isTaken = [...pieces, ...plan.bars].some(({ key }) => key === own);
      pieces.push({ kind: 'reverted', key: isTaken ? `${path}\nback ${one.id}` : own, path, reverted: one });
    }
  };
  let nextBar = 0;
  /** The bars of all hunks up to this line. */
  const addBars = (before: number): void => {
    for (
      let bar = plan.bars[nextBar];
      bar && (hunkStarts[nextBar] ?? 0) <= before;
      bar = plan.bars[nextBar]
    ) {
      addReverted(bar.old);
      if (bars || bar.hunk > 0 || bar.before > 0 || bar.title) pieces.push(bar);
      nextBar += 1;
    }
  };
  const hunkStarts: number[] = [];
  let sum = 0;
  for (const { hunk } of plan.bars) {
    hunkStarts.push(sum);
    sum += file.hunks?.[hunk]?.lines.length ?? 0;
  }
  let next = 0;
  /** All that stands before this line. */
  const addCuts = (before: number): boolean => {
    let short = false;
    for (let cut = cuts[next]; cut && cut.at <= before; cut = cuts[next]) {
      pieces.push(cut.piece);
      short = cut.short;
      next += 1;
    }
    return short;
  };
  for (const slice of slices) {
    let short = addCuts(slice.at);
    addBars(slice.at);
    let start = slice;
    const end = slice.at + slice.to - slice.from;
    for (let cut = cuts[next]; cut && cut.at < end; cut = cuts[next]) {
      const [head, tail] = splitSlice(start, cut.at - start.at, slice);
      pieces.push({ ...head, short });
      short = addCuts(cut.at);
      start = tail;
    }
    pieces.push(short === start.short ? start : { ...start, short });
  }
  addCuts(Infinity);
  addBars(Infinity);
  addReverted(Infinity);
  if (state === 'cut') note('cut end');
  return pieces;
}

function splitSlice(slice: Slice, lines: number, whole: Slice): readonly [Slice, Slice] {
  const to = slice.from + lines;
  const head = { ...slice, to };
  let { old, new: fresh } = slice;
  for (let at = slice.from; at < to; at += 1) {
    const [one, two] = countsOf(slice.source, at);
    old += one;
    fresh += two;
  }
  const key = `${whole.key}/${String(to - whole.from)}`;
  return [head, { ...slice, key, from: to, at: slice.at + lines, old, new: fresh, short: false }];
}

// --- Changes, texts and more lines ---

/** The first and the last line of each run of changed lines, by their places in the file. */
export function runsOf({ slices }: FilePlan): (readonly [first: number, last: number])[] {
  const runs: [number, number][] = [];
  let source: Source | undefined;
  let isOpen = false;
  for (const slice of slices) {
    if (slice.source !== source) isOpen = false;
    ({ source } = slice);
    for (let line = slice.from; line < slice.to; line += 1) {
      const kind = source.kind(line);
      const at = slice.at + line - slice.from;
      const run = runs.at(-1);
      if (kind === 'context') isOpen = false;
      else if (kind !== 'no-newline') {
        if (isOpen && run) run[1] = at;
        else runs.push([at, at]);
        isOpen = true;
      }
    }
  }
  return runs;
}

/** What a person looks for, as an expression that finds it in a line. The size of the letters does not count. */
export const expressionOf = (words: string): RegExp | undefined =>
  words === '' ? undefined : new RegExp(words.replaceAll(/[$()*+.?[\\\]^{|}]/g, String.raw`\$&`), 'giu');

/** A text that a search found. */
export interface Found {
  path: string;
  /** The place of its line in the file. */
  at: number;
  from: number;
  to: number;
}

export function findIn(plans: Iterable<FilePlan>, expression: RegExp): Found[] {
  const found: Found[] = [];
  for (const { file, slices } of plans)
    for (const slice of slices)
      for (let line = slice.from; line < slice.to; line += 1)
        for (const { index, 0: text } of slice.source.text(line).matchAll(expression))
          found.push({
            path: file.path,
            at: slice.at + line - slice.from,
            from: index,
            to: index + text.length,
          });
  return found;
}

/** The number of the line after the hunk, in the new file. */
const endOf = (hunk: DiffHunk): number =>
  hunk.newStart + hunk.lines.filter(({ kind }) => kind === 'context' || kind === 'added').length;

/**
 * The hunks with more unchanged lines, for example after `onMoreLines`. `first` is the number of the first line in the new
 * file. Hunks that touch each other after that become one.
 */
export function withMoreLines(
  hunks: readonly DiffHunk[],
  first: number,
  lines: readonly string[],
): readonly DiffHunk[] {
  const next = hunks.findIndex(({ newStart }) => newStart >= first + lines.length);
  const at = next < 0 ? hunks.length : next;
  const [before, after] = [hunks[at - 1], hunks[at]];
  const more = lines.map((text) => ({ kind: 'context' as const, text }));
  const joinsBefore = before !== undefined && endOf(before) === first;
  const joinsAfter = after !== undefined && after.newStart === first + lines.length;
  if (!joinsBefore && !joinsAfter) return hunks;
  const joined: DiffHunk = {
    ...(joinsBefore
      ? before
      : { ...after, oldStart: (after?.oldStart ?? 1) - lines.length, newStart: first }),
    lines: [...(joinsBefore ? before.lines : []), ...more, ...(joinsAfter ? after.lines : [])],
  };
  // The title names what is around the old start of the hunk.
  return [...hunks.slice(0, joinsBefore ? at - 1 : at), joined, ...hunks.slice(joinsAfter ? at + 1 : at)];
}
