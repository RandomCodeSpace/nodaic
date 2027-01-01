// All files of a view as one flat list of pieces: heads, slices of lines, bars and notes. Only data: nothing here knows the page.
//
// A person looks at the list while its files change. So a slice that has the same lines as before stays the same object, also
// if lines came above it, and nothing in it draws again. A slice knows only where its lines are: a line gets an object when it
// draws, because a page can have 400 files with 30,000 lines.
import type { ReactNode } from 'react';
import { fileKey } from './changed-files-plan.ts';
import { changesOf, goneOf, linesOf, type CodeGone, type CodeRange } from './code-lines.ts';
import {
  codeSource,
  countsOf,
  hunkSource,
  pairedSource,
  startsRow,
  type DiffPlace,
  type DiffSide,
  type Source,
} from './diff-lines.ts';
import type { DiffHunk, DiffLine, DiffStatus } from './diff-parse.ts';
import type { Tone } from './tone.ts';

interface FileFacts {
  /** The path of the file. Each path is there one time, or one time in each group. */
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

/** Files with a title of their own, for example the ones that are committed. The same path can be in two groups. */
export interface CodeGroup {
  id: string;
  /** Without it, the group has no line. */
  title?: string | undefined;
  /** The level of the title as a heading. Without it, 3. */
  level?: 2 | 3 | 4 | 5 | 6 | undefined;
  /** Quiet words beside the title, for example "2 files, 2 commits". */
  detail?: string | undefined;
  /** Something of your own below the title, for example the commits. It scrolls away with the title. */
  content?: ReactNode;
  files: readonly CodeFile[];
}

/** A group, or all files of a view without groups. */
export type Section = Omit<CodeGroup, 'id'> & { id?: string | undefined };

/** Names a file. */
export interface FilePlace {
  path: string;
  /** The `id` of its group. You need it only if the path can be in two groups. Without it, the first one counts. */
  group?: string | undefined;
}

/** Some lines of a file, from `from` to this one. Without `from`, it is one line. */
export interface CodeLines extends DiffPlace, FilePlace {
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

interface RevertedFacts extends FilePlace {
  id: string;
  added: number;
  removed: number;
}

/** What the person took back: a part of a file, or with no `line` all of it. */
export type CodeReverted =
  | (RevertedFacts & {
      /**
       * Where the hunk started in the old file: its `oldStart`. The old file does not change, so the place stays correct. The
       * application takes its hunk out of the file, and a line stands there.
       */
      line: number;
      after?: never;
    })
  | (RevertedFacts & {
      line?: undefined;
      /**
       * The path of the file that was before this one in the list. A view that showed the file knows its place, so only a file that
       * is not in `files` when the view starts needs it. Without a place, it is the first one.
       */
      after?: string | undefined;
    });

/** A part of a file, and not the complete one */
type RevertedPart = Extract<CodeReverted, { line: number }>;
type RevertedFile = Exclude<CodeReverted, RevertedPart>;
const isPart = (reverted: CodeReverted): reverted is RevertedPart => reverted.line !== undefined;
const isFile = (reverted: CodeReverted): reverted is RevertedFile => reverted.line === undefined;

/** A mark as places in the file */
export interface MarkSpan {
  from: number;
  to: number;
  tone: Tone;
  label: string | undefined;
  /** The side, if both ends are on the same one. */
  half: DiffSide | undefined;
}

/** 10 to 50 lines cost the same in a scroll, and one line for each piece a third more. */
export const sliceSize = 20;

/** Some lines, one below the other. */
export interface Slice {
  kind: 'lines';
  key: string;
  /** Its file: the `id` of a `FilePlan`. */
  file: string;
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

/** The start of a hunk, or of a change in a complete file. */
export interface BarPiece {
  kind: 'bar';
  key: string;
  file: string;
  /** Its place in the hunks or the changes of the file. */
  hunk: number;
  /** Its lines, by their places in the file: the first one, and the one after the last. A change can have only lines that are gone. */
  at: number;
  end: number;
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
  /** The title of a group and its content. It belongs to no file, so it has its own name there. */
  | { kind: 'group'; key: string; file: string; group: Section }
  | { kind: 'head'; key: string; file: string; folded: boolean }
  | Slice
  | BarPiece
  /**
   * `spot`: the line that is there now. `last`: it is after the last line. Open lines are in slices too, from `from` to the one
   * before `to`, and only the first one has the button. `old`: the number of the first of all `lines` in the old file.
   */
  | {
      kind: 'gone';
      key: string;
      file: string;
      spot: number;
      lines: readonly string[];
      from: number;
      to: number;
      old: number;
      open: boolean;
      last: boolean;
      /** What the line below it is, for the color behind the button. */
      ground: Line['kind'];
    }
  | { kind: 'note'; key: string; file: string; note: NoteKind }
  | { kind: 'place'; key: string; file: string; place: CodePlace; lost: boolean }
  | { kind: 'reverted'; key: string; file: string; reverted: RevertedPart }
  /** An empty place at the end, so that a head can stay at the start of the view. */
  | { kind: 'room'; key: string; file: string; height: number };

interface GoneLines {
  /** The number of the first one in the old file. */
  old: number;
  lines: readonly string[];
}

/** A file with its lines in their order. */
export interface FilePlan {
  /** Its name in the view: the path, or the group and the path. */
  id: string;
  group: string | undefined;
  file: CodeFile;
  /** All lines, also if the file is folded. */
  slices: readonly Slice[];
  /** So many names its slices got until now. */
  names: number;
  /** The hunks. In a complete file, each one is some changed lines without an unchanged one between them. */
  bars: readonly BarPiece[];
  /** The old lines that are not in a complete file, by the line that is there now. */
  gone: ReadonlyMap<number, GoneLines>;
  added: number;
  removed: number;
  /** The digits of the largest number. */
  digits: number;
  isCode: boolean;
  /** The old lines are at the left and the new ones at the right. A complete file has only one side. */
  two: boolean;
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

/** The lines of each row of two sides, by their places in the slice. -1: there is no line on this side. */
export type Row = readonly [old: number, fresh: number];
export function rowsIn({ source, from, to }: Slice): readonly Row[] | undefined {
  if (!source.half) return undefined;
  const rows: Row[] = [];
  for (let at = 0; at < to - from; at += 1) {
    const half = source.half(from + at);
    if (half === 'pair') rows.push([rows.pop()?.[0] ?? -1, at]);
    else rows.push([half === 'new' ? -1 : at, half === 'old' ? -1 : at]);
  }
  return rows;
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

const countOf = (slices: readonly Slice[]): number => {
  const last = slices.at(-1);
  return last ? last.at + last.to - last.from : 0;
};

/** The place of an old line in a complete file, or the one of the lines that are gone and its place in them. */
function findOld(plan: FilePlan, line: number): { at: number; spot?: number; index?: number } {
  const { bars, gone, slices } = plan;
  const bar = bars.findLast(({ old }) => old <= line);
  if (!bar) return { at: line - 1 };
  if (line > bar.oldEnd) return { at: bar.end + line - bar.oldEnd - 1 };
  let { old } = bar;
  for (let { at } = bar; at <= bar.end; at += 1) {
    const count = gone.get(at + 1)?.lines.length ?? 0;
    if (line < old + count) return { at, spot: at + 1, index: line - old };
    old += count;
    if (at < bar.end && slices[0]?.source.kind(at) === 'removed') {
      if (line === old) return { at };
      old += 1;
    }
  }
  return { at: bar.end };
}

/** Where a line of a complete file was that is gone now: the line that is there now, and its place in the old ones there. */
export function goneAt(
  plan: FilePlan,
  { side, line }: DiffPlace,
): { spot: number; index: number } | undefined {
  const { spot, index } = plan.isCode && side === 'old' && line >= 1 ? findOld(plan, line) : {};
  return spot === undefined || index === undefined ? undefined : { spot, index };
}

/** The place of a line in all lines of the file. */
export function findLine(plan: FilePlan, { side, line }: DiffPlace): number | undefined {
  const { slices } = plan;
  // Inside, a line that is not on this side has the number 0.
  if (line < 1) return undefined;
  if (plan.isCode && side === 'old' && plan.bars.length > 0) {
    const { at, spot } = findOld(plan, line);
    return spot === undefined && at < countOf(slices) ? at : undefined;
  }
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
  one.kind(at) === two.kind(other) &&
  one.half?.(at) === two.half?.(other) &&
  one.text(at) === two.text(other);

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
  file: string,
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
        file,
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
        if (!startsRow(source, at + own.to - own.from)) return false;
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
        if (at - start >= sliceSize && startsRow(source, at)) add(at);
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

/** The changes of a complete file, and its old lines with the numbers that come from them. */
function changesIn(
  id: string,
  source: Source,
  places: ReadonlyMap<number, readonly string[]>,
): Pick<FilePlan, 'bars' | 'gone'> {
  const bars: BarPiece[] = [];
  const gone = new Map<number, GoneLines>();
  /** The next line of each file. */
  let [old, fresh] = [1, 1];
  let open: BarPiece | undefined;
  for (let at = 0; at <= source.count; at += 1) {
    const lines = places.get(at + 1);
    const kind = at < source.count ? source.kind(at) : 'context';
    if (lines || kind !== 'context') {
      if (!open) {
        const start = { old, new: fresh, oldEnd: old - 1, newEnd: fresh - 1, before: 0, title: '' };
        open = { kind: 'bar', key: '', file: id, hunk: bars.length, at, end: at, ...start };
        bars.push(open);
      }
      if (lines) {
        gone.set(at + 1, { old, lines });
        old += lines.length;
      }
      if (kind === 'removed') old += 1;
      if (kind === 'added') fresh += 1;
      open.oldEnd = old - 1;
      open.newEnd = fresh - 1;
      open.end = kind === 'context' ? at : at + 1;
    }
    if (kind !== 'context') continue;
    open = undefined;
    old += 1;
    fresh += 1;
  }
  for (const bar of bars) bar.key = barKey(id, bar.old, bar.oldEnd < bar.old);
  return { bars, gone };
}

const madeHunks = new WeakMap<BarPiece, DiffHunk>();

/** A hunk of the file. A complete one has only its changed lines, and it is made when somebody needs it. */
export function hunkAt({ file, bars, gone, slices }: FilePlan, index: number): DiffHunk | undefined {
  if (file.hunks) return file.hunks[index];
  const bar = bars[index];
  if (!bar) return undefined;
  const known = madeHunks.get(bar);
  if (known) return known;
  const source = slices[0]?.source;
  const lines: DiffLine[] = [];
  for (let { at } = bar; at <= bar.end; at += 1) {
    for (const text of gone.get(at + 1)?.lines ?? []) lines.push({ kind: 'removed', text });
    if (source && at < bar.end)
      lines.push({ kind: source.kind(at) === 'added' ? 'added' : 'removed', text: source.text(at) });
  }
  const made: DiffHunk = { oldStart: bar.old, newStart: bar.new, lines };
  madeHunks.set(bar, made);
  return made;
}

const noneGone: FilePlan['gone'] = new Map();

function planFile(
  file: CodeFile,
  group: string | undefined,
  last: FilePlan | undefined,
  sideBySide: boolean,
): FilePlan {
  const { path, hunks, code } = file;
  const id = fileKey(path, group);
  // The names of a file do not depend on the other files: they can come in a different order in the next visit, and the view
  // keeps its place and the heights by these names.
  let names = last?.names ?? 0;
  const newKey = (): string => `${id}\nlines ${String((names += 1))}`;
  const facts = {
    id,
    group,
    file,
    bars: [],
    gone: noneGone,
    added: file.added ?? 0,
    removed: file.removed ?? 0,
    digits: 1,
  };
  if (code !== undefined) {
    const lines = linesOf(code);
    const kinds = changesOf(lines.length, file.addedLines, file.removedLines);
    const source = codeSource(lines, kinds);
    const slices = cutSlices(id, [{ source, old: 1, new: 1 }], last?.slices ?? [], newKey);
    const old = goneOf(file.gone, lines.length);
    const { bars, gone } = kinds || old.size > 0 ? changesIn(id, source, old) : facts;
    const largest = Math.max(lines.length, gone.size > 0 ? (bars.at(-1)?.oldEnd ?? 0) : 0);
    return { ...facts, names, slices, bars, gone, digits: String(largest).length, isCode: true, two: false };
  }
  const bars: BarPiece[] = [];
  let [added, removed, largest, oldEnd, at] = [0, 0, 1, 0, 0];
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
    const key = barKey(id, old, oldEnd < old);
    bars.push({
      kind: 'bar',
      key,
      file: id,
      hunk: index,
      at,
      end: at + hunk.lines.length,
      title: hunk.title ?? '',
      old,
      new: fresh,
      oldEnd,
      newEnd,
      before,
    });
    at += hunk.lines.length;
    added += plus;
    removed += minus;
    largest = Math.max(largest, oldEnd, newEnd);
  }
  const starts = (hunks ?? []).map((hunk) => ({
    source: sideBySide ? pairedSource(hunk) : hunkSource(hunk),
    old: hunk.oldStart,
    new: hunk.newStart,
  }));
  const slices = cutSlices(id, starts, last?.slices ?? [], newKey);
  return {
    ...facts,
    names,
    slices,
    bars,
    added: file.added ?? added,
    removed: file.removed ?? removed,
    digits: String(largest).length,
    isCode: false,
    two: sideBySide && hunks !== undefined,
  };
}

// --- All files ---

/** What else decides what the list has. */
export interface PlanInput {
  sections: readonly Section[];
  /** The files that the person folded or opened. It is always the opposite of the start. */
  folds: ReadonlySet<string>;
  /** The places with old lines that the person opened or closed. It is always the opposite of the start. */
  open: ReadonlySet<string>;
  /** Old lines are open from the start. */
  goneOpen: boolean;
  places: readonly CodePlace[];
  /** The parts that the person took back. */
  reverted: readonly CodeReverted[];
  /** The keys of the places that somebody writes in. They stay below the head of a folded file. */
  written: ReadonlySet<string>;
  heads: boolean;
  /** There is room for the old and the new lines beside each other. */
  sideBySide: boolean;
  /** Each hunk has a bar, and each change of a complete file. */
  bars: boolean;
}

export interface CodePlan {
  pieces: readonly CodePiece[];
  files: ReadonlyMap<string, FilePlan>;
  /** The files that were taken back as a whole, by their `id`. */
  backs: ReadonlyMap<string, CodeReverted>;
  /** The `id` of a file. Without a group, it is the first one with this path. */
  idOf: (place: FilePlace) => string | undefined;
}

/** The last value of a callback. Without groups, there is none: a function of the application can have a second value of its own. */
export const groupOf = ({ group }: FilePlan): [group?: string] => (group === undefined ? [] : [group]);

/** The old file does not change, so this names the same lines also when lines come or go before them. */
const goneKey = (file: string, old: number): string => `${file}\ngone ${String(old)}`;
/** A new answer to "are they open?" ends what the person opened or closed. */
export const openKey = (gone: string, goneOpen: boolean): string => `${gone}\n${String(goneOpen)}`;
/** A hunk without an old line can start at the same line as the next one. */
const barKey = (file: string, old: number, isEmpty = false): string =>
  `${file}\nbar ${String(old)}${isEmpty ? ' empty' : ''}`;
export const placeKey = ({ id }: Pick<CodePlace, 'id'>): string => `place\n${id}`;
/** A new answer to "did the person read it?" ends what they folded or opened. */
export const foldKey = ({ id, file: { viewed = false } }: FilePlan): string => `${id}\n${String(viewed)}`;
/** No file has this name. */
const groupKey = (id: string): string => `  ${id}`;

const noPieces: readonly CodePiece[] = [];

/** The head of a file that is gone needs only its names. */
const goneFile = ({ path, added, removed }: CodeReverted): CodeFile => ({
  path,
  added,
  removed,
  state: 'unchanged',
});

/** The file before each one that was taken back, from the last list. The one before it can be gone too. */
function withPlaces(
  whole: readonly RevertedFile[],
  sections: readonly Section[],
  last: readonly Section[],
): readonly RevertedFile[] {
  const left = new Set([...sections.flatMap(({ files }) => files), ...whole].map(({ path }) => path));
  return whole.map((each) => {
    if (each.after !== undefined) return each;
    for (const { id, files } of last) {
      const at = files.findIndex(({ path }) => path === each.path);
      if (at < 0 || (each.group !== undefined && each.group !== id)) continue;
      const after = files.slice(0, at).findLast(({ path }) => left.has(path))?.path;
      return { ...each, after, group: each.group ?? id };
    }
    return each;
  });
}

/**
 * The files that were taken back come to their places again. They have no lines, also if the application still gives them.
 * `last` is the list before this one.
 */
function withReverted(
  sections: readonly Section[],
  reverted: readonly CodeReverted[],
  last: readonly Section[],
): readonly Section[] {
  const own = reverted.filter(isFile);
  if (own.length === 0) return sections;
  const whole = withPlaces(own, sections, last);
  const isGrouped = sections.some(({ id }) => id !== undefined);
  const sectionOf = ({ path, after, group }: RevertedFile): Section | undefined => {
    if (!isGrouped) return sections[0];
    if (group !== undefined) return sections.find(({ id }) => id === group);
    const has = (name: string | undefined): Section | undefined =>
      sections.find(({ files }) => files.some((file) => file.path === name));
    return has(path) ?? has(after) ?? sections[0];
  };
  const found = sections.map((section): Section => {
    let left = whole.filter((each) => sectionOf(each) === section);
    if (left.length === 0) return section;
    const files = [...section.files];
    const names = new Set(files.map(({ path }) => path));
    for (const each of left)
      if (names.has(each.path)) files[files.findIndex(({ path }) => path === each.path)] = goneFile(each);
    left = left.filter(({ path }) => !names.has(path));
    /** How many came behind a file already. The one that was taken back first was before the others. */
    const counts = new Map<string | undefined, number>();
    while (left.length > 0) {
      const rest: typeof left = [];
      for (const each of left) {
        const { after } = each;
        const at = after === undefined ? 0 : files.findIndex(({ path }) => path === after) + 1;
        // It can stand behind one that comes later in this list.
        if (after !== undefined && at === 0) {
          rest.push(each);
          continue;
        }
        const count = counts.get(after) ?? 0;
        files.splice(at + count, 0, goneFile(each));
        counts.set(after, count + 1);
      }
      if (rest.length === left.length) {
        files.push(...rest.map(goneFile));
        break;
      }
      left = rest;
    }
    return { ...section, files };
  });
  // Its group is gone too.
  const lost = whole.filter((each) => !sectionOf(each));
  const groups = new Set(lost.map(({ group }) => group));
  for (const id of groups) found.push({ id, files: lost.filter(({ group }) => group === id).map(goneFile) });
  return found;
}

export function codePlanner(): (input: PlanInput) => CodePlan {
  let files = new Map<string, FilePlan>();
  let done = new Map<string, { state: readonly unknown[]; pieces: readonly CodePiece[] }>();
  let shown: readonly Section[] = [];
  return ({ sections: given, folds, open, places, reverted, written, heads, sideBySide, bars, goneOpen }) => {
    const sections = withReverted(given, reverted, shown);
    shown = sections;
    const nextFiles = new Map<string, FilePlan>();
    const nextDone: typeof done = new Map();
    const firsts = new Map<string, string>();
    for (const { id: group, files: own } of sections)
      for (const file of own) {
        const id = fileKey(file.path, group);
        if (nextFiles.has(id)) continue;
        const last = files.get(id);
        const isSame =
          last && last.two === (sideBySide && file.hunks !== undefined) && sameFile(last.file, file);
        nextFiles.set(id, isSame ? last : planFile(file, group, last, sideBySide));
        if (!firsts.has(file.path)) firsts.set(file.path, id);
      }
    const isGrouped = sections.some(({ id }) => id !== undefined);
    const idOf = ({ path, group }: FilePlace): string | undefined => {
      if (!isGrouped || group === undefined) return firsts.get(path);
      const id = fileKey(path, group);
      return nextFiles.has(id) ? id : undefined;
    };
    const byFile = <Value extends FilePlace>(values: readonly Value[]): ReadonlyMap<string, Value[]> => {
      const found = new Map<string, Value[]>();
      for (const value of values) {
        const id = idOf(value);
        const own = id === undefined ? undefined : found.get(id);
        if (own) own.push(value);
        else if (id !== undefined) found.set(id, [value]);
      }
      return found;
    };
    const [placesOf, revertedOf] = [byFile(places), byFile(reverted.filter(isPart))];
    const backs = new Map(
      [...byFile(reverted.filter(isFile))].flatMap(([id, [back]]) => (back ? [[id, back]] : [])),
    );
    const filePieces = (plan: FilePlan): readonly CodePiece[] => {
      const { id, file } = plan;
      const folded = backs.has(id) || (heads && folds.has(foldKey(plan)) !== (file.viewed ?? false));
      const all = placesOf.get(id) ?? [];
      const own = folded ? all.filter((place) => written.has(placeKey(place))) : all;
      const isOpen = open.size === 0 ? [] : [...open].filter((key) => key.startsWith(`${id}\n`));
      const back = folded ? [] : (revertedOf.get(id) ?? []);
      const state = [
        plan,
        folded,
        heads,
        bars,
        goneOpen,
        isOpen.join('\n'),
        ...own.flatMap(factsOf),
        ...back,
      ];
      const look = { folded, heads, bars, open, goneOpen };
      const before = done.get(id);
      const mine =
        before && sameList(before.state, state)
          ? before.pieces
          : keepPieces(
              before?.pieces ?? noPieces,
              piecesOf(plan, look, own, back, before?.pieces ?? noPieces),
            );
      nextDone.set(id, { state, pieces: mine });
      return mine;
    };
    const pieces: CodePiece[] = [];
    for (const section of sections) {
      const { id: group, title, content } = section;
      if (group !== undefined && (title || content))
        pieces.push({ kind: 'group', key: groupKey(group), file: groupKey(group), group: section });
      for (const { path } of section.files) {
        const plan = nextFiles.get(fileKey(path, group));
        if (!plan || nextDone.has(plan.id)) continue;
        for (const piece of filePieces(plan)) pieces.push(piece);
      }
    }
    files = nextFiles;
    done = nextDone;
    return { pieces, files: nextFiles, backs, idOf };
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
  /** What stands first between the same two lines. */
  rank: Rank;
  pieces: readonly CodePiece[];
}
/** What belongs to the line before, then what is about the lines after it, and then the old lines. */
type Rank = 'place' | 'reverted' | 'bar' | 'gone';
const ranks: readonly Rank[] = ['place', 'reverted', 'bar', 'gone'];

const inOrder = (places: ReadonlyMap<number, readonly CodePiece[]>): CodePiece[] =>
  [...places].toSorted(([one], [two]) => one - two).flatMap(([, own]) => own);

/** The lines that are gone, in slices. A place stands below its own line. */
function goneSlices(
  gone: Extract<CodePiece, { kind: 'gone' }>,
  places: ReadonlyMap<number, readonly CodePiece[]>,
): CodePiece[] {
  if (!gone.open) return [...inOrder(places), gone];
  const pieces: CodePiece[] = [];
  let from = 0;
  for (let to = 1; to <= gone.lines.length; to += 1) {
    const own = places.get(to - 1);
    if (!own && to - from < sliceSize && to < gone.lines.length) continue;
    pieces.push(
      { ...gone, key: from === 0 ? gone.key : `${gone.key}/${String(from)}`, from, to },
      ...(own ?? []),
    );
    from = to;
  }
  return pieces;
}

function piecesOf(
  plan: FilePlan,
  {
    folded,
    heads,
    bars,
    open,
    goneOpen,
  }: Pick<PlanInput, 'heads' | 'bars' | 'open' | 'goneOpen'> & { folded: boolean },
  places: readonly CodePlace[],
  reverted: readonly RevertedPart[],
  lastPieces: readonly CodePiece[],
): CodePiece[] {
  const { id, file, slices, gone, isCode } = plan;
  const { state = 'ready' } = file;
  const pieces: CodePiece[] = [];
  // A file that was taken back always has its line.
  if (heads || folded) pieces.push({ kind: 'head', key: id, file: id, folded });
  const note = (kind: NoteKind): void => {
    pieces.push({ kind: 'note', key: `${id}\n${kind}`, file: id, note: kind });
  };
  const total = countOf(slices);
  const hasLines = total > 0 || gone.size > 0;
  const isEmpty = !hasLines && (file.hunks !== undefined || file.code !== undefined);

  const cuts: Cut[] = [];
  const lost: CodePiece[] = [];
  /** The places at lines that are gone, by the line that is there now, and then by the old line. */
  const atGone = new Map<number, Map<number, CodePiece[]>>();
  for (const place of places) {
    const at = findLine(plan, place);
    const old = goneAt(plan, place);
    const piece: CodePiece = {
      kind: 'place',
      key: placeKey(place),
      file: id,
      place,
      // Nobody knows the lines yet, so nobody can say that one went away.
      lost: at === undefined && !old && !(total === 0 && (state === 'loading' || state === 'waiting')),
    };
    if (at !== undefined) cuts.push({ at: rowEnd(slices, at), rank: 'place', pieces: [piece] });
    else if (!old) lost.push(piece);
    else {
      const own = atGone.get(old.spot) ?? new Map<number, CodePiece[]>();
      atGone.set(old.spot, own.set(old.index, [...(own.get(old.index) ?? []), piece]));
    }
  }
  const byPlace = (one: Cut, two: Cut): number =>
    one.at - two.at || ranks.indexOf(one.rank) - ranks.indexOf(two.rank);
  if (folded) {
    for (const [spot, own] of atGone) cuts.push({ at: spot - 1, rank: 'gone', pieces: inOrder(own) });
    return [...pieces, ...lost, ...cuts.toSorted(byPlace).flatMap((cut) => cut.pieces)];
  }

  /** The line in the place of a part that the person took back. `used`: the pieces that have a name already. */
  const revertedPiece = (one: RevertedPart, used: readonly CodePiece[]): CodePiece => {
    // It has the name of the bar that was there. So the list holds this place, and nothing moves for the reader.
    const names = [barKey(id, one.line), barKey(id, one.line, true)] as const;
    const own = names.find((name) => lastPieces.some(({ key }) => key === name)) ?? names[0];
    const isTaken = [...used, ...plan.bars].some(({ key }) => key === own);
    return { kind: 'reverted', key: isTaken ? `${id}\nback ${one.id}` : own, file: id, reverted: one };
  };
  if (isCode) {
    for (const [spot, { old, lines }] of gone) {
      const own = atGone.get(spot) ?? new Map<number, CodePiece[]>();
      const key = goneKey(id, old);
      const last = spot > total;
      const piece: CodePiece = {
        kind: 'gone',
        key,
        file: id,
        spot,
        lines,
        from: 0,
        to: lines.length,
        old,
        open: open.has(openKey(key, goneOpen)) !== goneOpen,
        last,
        ground: last ? 'context' : (slices[0]?.source.kind(spot - 1) ?? 'context'),
      };
      cuts.push({ at: spot - 1, rank: 'gone', pieces: goneSlices(piece, own) });
    }
    if (bars) for (const bar of plan.bars) cuts.push({ at: bar.at, rank: 'bar', pieces: [bar] });
    const used: CodePiece[] = [];
    for (const one of reverted.toSorted((a, b) => a.line - b.line)) {
      const piece = revertedPiece(one, used);
      used.push(piece);
      cuts.push({ at: findOld(plan, one.line).at, rank: 'reverted', pieces: [piece] });
    }
  }
  cuts.sort(byPlace);

  if (state === 'failed') note('failed');
  if (state === 'cut') note('cut');
  pieces.push(...lost);
  if ((state === 'waiting' || state === 'loading') && !hasLines && !isEmpty) note('waiting');
  if (state === 'large' || state === 'binary' || state === 'unchanged' || state === 'whitespace') note(state);
  if (isEmpty && reverted.length === 0 && state !== 'cut' && state !== 'failed')
    note(isCode ? 'empty' : 'unchanged');

  const back = isCode ? [] : reverted.toSorted((one, two) => one.line - two.line);
  /** The parts that were before this line of the old file. */
  const addReverted = (before: number): void => {
    for (let one = back[0]; one && one.line <= before; one = back[0]) {
      back.shift();
      pieces.push(revertedPiece(one, pieces));
    }
  };
  let nextBar = 0;
  /** The bars of all hunks up to this line. The ones of a complete file are between its lines already. */
  const addBars = (before: number): void => {
    if (isCode) return;
    for (let bar = plan.bars[nextBar]; bar && bar.at <= before; bar = plan.bars[nextBar]) {
      addReverted(bar.old);
      if (bars || bar.hunk > 0 || bar.before > 0 || bar.title) pieces.push(bar);
      nextBar += 1;
    }
  };
  let next = 0;
  /** All that stands before this line. `true`: the line needs room at its end for the button of the old lines. */
  const addCuts = (before: number): boolean => {
    let short = false;
    for (let cut = cuts[next]; cut && cut.at <= before; cut = cuts[next]) {
      pieces.push(...cut.pieces);
      short = cut.rank === 'gone';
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

/** Where the row of a line ends. */
function rowEnd(slices: readonly Slice[], at: number): number {
  const slice = sliceAt(slices, at);
  return slice && !startsRow(slice.source, slice.from + at + 1 - slice.at) ? at + 2 : at + 1;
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

/**
 * The first and the last line of each run of changed lines, by their places in the file. If a complete file only lost lines at a
 * place, the last one is before the first one.
 */
export function runsOf({ slices, bars, isCode }: FilePlan): (readonly [first: number, last: number])[] {
  if (isCode) return bars.map(({ at, end }) => [at, end - 1]);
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
  file: string;
  /** The place of its line in the file. */
  at: number;
  from: number;
  to: number;
}

export function findIn(plans: Iterable<FilePlan>, expression: RegExp): Found[] {
  const found: Found[] = [];
  for (const { id, slices } of plans)
    for (const slice of slices)
      for (let line = slice.from; line < slice.to; line += 1)
        for (const { index, 0: text } of slice.source.text(line).matchAll(expression))
          found.push({
            file: id,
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
