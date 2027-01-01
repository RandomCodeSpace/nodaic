// The commands of a log as one flat list of pieces: heads, slices of lines and a foot. Only data: nothing here knows the page.
//
// An output grows at its end, many times in a second. So the list of pieces stays the same object while only the last slice
// gets longer: the engine then reads no list of thousands of keys for one new line.
import { terminalText } from './terminal-text.ts';

export type CommandState = 'running' | 'done' | 'failed' | 'stopped';

export interface CommandEntry {
  /** It stays the same while the command runs. Each id is there one time. */
  id: string;
  /** What a person types, without the `$`. It can have some lines. */
  command: string;
  /**
   * What the command wrote, as one text or as a list of lines. When it grows, give the longer text or a new list. It can have
   * the codes of a terminal: nobody sees them, and no copy has them.
   */
  output?: string | readonly string[] | undefined;
  /** It is `done` if you do not set this. */
  state?: CommandState | undefined;
  /** The result in some words at the end of the head, for example "exit 1, 0.3 s". */
  result?: string | undefined;
  /** Quiet words above the output that are not a part of it, for example "Earlier output was dropped." No copy has them. */
  note?: string | undefined;
  /** What went wrong, below the output, for example "The connection closed before the end." No copy has it. */
  problem?: string | undefined;
}

/** So many lines are one element. One line for each element costs more in a scroll, and more lines cost more to grow. */
export const sliceSize = 50;

/** Some lines, by the place of their letters in a text, or by their numbers in a list of lines. */
export interface OutputSlice {
  from: number;
  to: number;
  lines: number;
  letters: number;
}

export interface LogPiece {
  kind: 'head' | 'lines' | 'foot';
  key: string;
  id: string;
  /** The place of the slice in its command. */
  at: number;
}

type Output = NonNullable<CommandEntry['output']>;

interface EntryPlan {
  output: Output;
  slices: readonly OutputSlice[];
  pieces: readonly LogPiece[];
  isLast: boolean;
}

export interface LogPlan {
  pieces: readonly LogPiece[];
  entries: ReadonlyMap<string, EntryPlan & { entry: CommandEntry }>;
}

/** The text of a slice, as a terminal shows it. The end of its last line is not in it. */
export function textOf(output: Output, { from, to }: OutputSlice): string {
  return terminalText(
    typeof output === 'string' ? output.slice(from, to) : output.slice(from, to).join('\n'),
  );
}

export const wholeText = (output: Output): string =>
  terminalText(typeof output === 'string' ? output : output.join('\n'));

/** All commands with their outputs, for a copy. */
export const wholeLog = (entries: readonly CommandEntry[]): string =>
  entries
    .flatMap(({ command, output = '' }) => [command, ...(output.length > 0 ? [wholeText(output)] : [])])
    .join('\n');

const isLonger = (output: Output, last: Output): boolean => {
  if (typeof output === 'string') return typeof last === 'string' && output.startsWith(last);
  return (
    typeof last !== 'string' && last.length <= output.length && last.every((line, at) => line === output[at])
  );
};

/** Cuts an output into slices. All slices of the shorter output but its last one stay the same objects. */
export function cutOutput(
  output: Output,
  last?: { output: Output; slices: readonly OutputSlice[] },
): OutputSlice[] {
  const slices = last && isLonger(output, last.output) ? last.slices.slice(0, -1) : [];
  const before = slices.at(-1);
  // Between two slices of a text is the end of a line.
  let from = before ? before.to + (typeof output === 'string' ? 1 : 0) : 0;
  if (typeof output !== 'string') {
    for (; from < output.length; from += sliceSize) {
      const to = Math.min(from + sliceSize, output.length);
      let letters = 0;
      for (let at = from; at < to; at += 1) letters += (output[at]?.length ?? 0) + 1;
      slices.push({ from, to, lines: to - from, letters });
    }
    return slices;
  }
  // The end of the last line is no line.
  const end = output.endsWith('\n') ? output.length - 1 : output.length;
  while (from < end || (from === end && end < output.length)) {
    let [to, lines] = [from - 1, 0];
    while (lines < sliceSize && to < end) {
      const next = output.indexOf('\n', to + 1);
      to = next < 0 || next > end ? end : next;
      lines += 1;
    }
    slices.push({ from, to, lines, letters: to - from });
    from = to + 1;
  }
  return slices;
}

/** So many lines and letters fill each view. */
const enough = { lines: 400, letters: 40_000 };

/** The last commands, which fill the first picture. 50 commands with 10,000 lines each would make it wait. */
export function lastEntries(entries: readonly CommandEntry[]): readonly CommandEntry[] {
  let [lines, letters] = [0, 0];
  const first = entries.findLastIndex(({ output = '' }) => {
    lines += typeof output === 'string' ? 2 : 2 + output.length;
    letters += typeof output === 'string' ? output.length : 0;
    return lines > enough.lines || letters > enough.letters;
  });
  return first <= 0 ? entries : entries.slice(first);
}

export function logPlanner(): (entries: readonly CommandEntry[]) => LogPlan {
  let known = new Map<string, EntryPlan & { entry: CommandEntry }>();
  let pieces: readonly LogPiece[] = [];
  return (entries) => {
    const next: typeof known = new Map();
    const lastId = entries.at(-1)?.id;
    for (const entry of entries) {
      const { id, output = '' } = entry;
      if (next.has(id)) continue;
      const last = known.get(id);
      const isLast = id === lastId;
      const slices = last?.output === output ? last.slices : cutOutput(output, last);
      const isSame = last?.slices.length === slices.length && last.isLast === isLast;
      next.set(id, {
        entry,
        output,
        slices,
        isLast,
        pieces: isSame ? last.pieces : piecesOf(id, slices.length, isLast),
      });
    }
    const before = [...known.values()];
    const isSame =
      before.length === next.size &&
      [...next.values()].every(({ pieces: own }, at) => own === before[at]?.pieces);
    known = next;
    if (!isSame) pieces = Array.from(next.values(), ({ pieces: own }) => own).flat();
    return { pieces, entries: next };
  };
}

function piecesOf(id: string, slices: number, isLast: boolean): LogPiece[] {
  const pieces: LogPiece[] = [{ kind: 'head', key: id, id, at: -1 }];
  for (let at = 0; at < slices; at += 1) pieces.push({ kind: 'lines', key: `${id}\n${String(at)}`, id, at });
  // Only the last command has buttons below its output.
  if (isLast) pieces.push({ kind: 'foot', key: `${id}\nfoot`, id, at: slices });
  return pieces;
}

/** The commands with what is in the page of each. */
export interface LogPart {
  id: string;
  /** The head is one of the items in the page, and not only at the start of the view. */
  hasHead: boolean;
  hasFoot: boolean;
  /** The slices in the page. */
  from: number;
  to: number;
}

export function partsOf(pieces: readonly LogPiece[], first: number, end: number): LogPart[] {
  const parts: LogPart[] = [];
  for (const { kind, id, at } of pieces.slice(first, end)) {
    let part = parts.at(-1);
    if (part?.id !== id) {
      part = { id, hasHead: false, hasFoot: false, from: Math.max(at, 0), to: Math.max(at, 0) };
      parts.push(part);
    }
    if (kind === 'head') part.hasHead = true;
    else if (kind === 'foot') part.hasFoot = true;
    else part.to = at + 1;
  }
  return parts;
}

const heightOf = (words: string | undefined): number => (words ? 24 : 0);

/** The height that a piece can have. The numbers are the ones of the CSS. */
export function guessHeight({ kind, id, at }: LogPiece, { entries }: LogPlan, width: number): number {
  const own = entries.get(id);
  // The two texts are a part of the piece before them.
  if (kind === 'head')
    return 48 + heightOf(own?.entry.note) + (own?.slices.length === 0 ? heightOf(own.entry.problem) : 0);
  if (kind === 'foot') return 40;
  const slice = own?.slices[at];
  if (!slice) return 0;
  const last = at === own.slices.length - 1 ? heightOf(own.entry.problem) : 0;
  // A look at each line of 50 long outputs would cost more than a wrong guess, which the engine corrects.
  const columns = Math.max(20, (width - 42) / 7.8);
  return Math.max(slice.lines, Math.ceil(slice.letters / columns)) * 20 + last;
}
