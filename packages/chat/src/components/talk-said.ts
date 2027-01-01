// The words of an entry, as a person sees them. The views draw them, "Find" counts in them, and a copy has them. So a hit in
// the data is always a hit in the page.
import type {
  AskedEntry,
  Entry,
  EntryFile,
  LineEntry,
  StepEntry,
  TurnEntry,
  TurnPart,
} from './talk-entries.ts';
import { wordsOf } from './talk-words.ts';
import type { TextFormat } from './text-format.ts';
import type { ChatWords } from './words.tsx';

export const stateWords = (words: ChatWords, state: StepEntry['state']): string | undefined =>
  state === 'failed'
    ? words.failed
    : state === 'running'
      ? words.running
      : state === 'waiting'
        ? words.waiting
        : state === 'stopped'
          ? words.stopped
          : undefined;

/** It changed lines of files. */
export const hasLines = ({ added = 0, removed = 0 }: StepEntry | TurnPart): boolean =>
  added > 0 || removed > 0;

/** The words at the end of a step. The point or the bar says that it runs. */
export const endOf = (words: ChatWords, entry: StepEntry): string | undefined =>
  entry.result ??
  (entry.state === 'running' || entry.failed !== undefined || hasLines(entry)
    ? undefined
    : stateWords(words, entry.state));

/** Between the result of a step and what failed in it */
export const andFailed = ', ';

/** A time that a person can read. A wrong one of the application shows nothing. */
export const lengthOf = (took: number | undefined): number | undefined =>
  took !== undefined && Number.isFinite(took) && took >= 0 ? took : undefined;

/** A turn that opens and says nothing else has the word for its steps. */
export function turnSaid(
  words: ChatWords,
  { state, stateLabel, text, took, opens, steps }: TurnEntry,
): string {
  const said = [stateLabel ?? (state === 'running' ? undefined : stateWords(words, state)), text]
    .filter(Boolean)
    .join(' · ');
  if (said !== '') return said;
  if (state === 'running') return words.running;
  const folds = opens === true || (steps !== undefined && steps.length > 0);
  return folds && lengthOf(took) === undefined ? words.steps : '';
}

/** `DiffCount` has the same letters, without a space between them. */
function linesSaid({ added = 0, removed = 0 }: StepEntry | TurnPart, count: Voice['count']): string {
  const plus = added > 0 ? `+${count(added)}` : '';
  return `${plus}${removed > 0 ? `−${count(removed)}` : ''}`;
}

/** The place of the time in the words of a line that counts down. */
const timeSign = '{time}';

/** The words of a line before and after its time. Without a time, all of them are before it. */
export function lineParts({ text, until }: LineEntry): { before: string; after: string | undefined } {
  const at = text.indexOf(timeSign);
  if (at < 0) return { before: text, after: undefined };
  const before = text.slice(0, at);
  const after = text.slice(at + timeSign.length).replaceAll(timeSign, '');
  if (until !== undefined) return { before, after };
  // The moment is not known.
  return { before: joined(before.trimEnd(), after.trimStart()), after: undefined };
}

const joined = (...parts: (string | undefined)[]): string => parts.filter(Boolean).join(' ');

const fileSaid = ({ name, detail, picture }: EntryFile): string | undefined =>
  picture === undefined ? joined(name, detail) : undefined;

/** A message with more letters shows only its start: a log that somebody pasted has thousands of lines. */
const longMessage = 8000;
const startOfLong = 1500;
const linesOfLong = 20;

export const isLong = (text: string): boolean => text.length > longMessage;

/** The start of a long message, up to the end of a line. */
export function startOf(text: string): string {
  const start = text.slice(0, startOfLong).split('\n');
  // The last line is not complete. If it is most of the start, the text has long lines.
  if (start.length > 1 && (start.at(-1)?.length ?? 0) < startOfLong / 2) start.pop();
  return start.slice(0, linesOfLong).join('\n');
}

export interface Voice {
  words: ChatWords;
  /** A number in the language of the page */
  count: (count: number) => string;
  format: TextFormat;
  userFormat: TextFormat;
  filesAt: 'start' | 'end';
}

const lineWords = (format: TextFormat, text: string): string => format.lineWords?.(text) ?? text;

const askedSaid = (format: TextFormat, { by, question, answer }: AskedEntry): string =>
  joined(by, lineWords(format, question), answer);

/** The text that the page has for an entry which is one piece. Hidden words, times and buttons are not in it. */
export function saidOf(
  entry: Entry,
  open: boolean,
  { words, count, format, userFormat, filesAt }: Voice,
): string {
  switch (entry.kind) {
    case 'user':
    case 'incoming': {
      const { blocks } = wordsOf(
        userFormat,
        isLong(entry.text) && !open ? startOf(entry.text) : entry.text,
      ).cut;
      const own = blocks.map((block) => userFormat.words?.(block) ?? block.text);
      if (entry.kind === 'incoming') own[0] = joined(entry.sender.name, own[0]);
      const files = entry.files?.map(fileSaid) ?? [];
      return (filesAt === 'start' ? [...files, ...own] : [...own, ...files])
        .filter((part) => part !== undefined)
        .join('\n');
    }
    case 'line': {
      const { before, after } = lineParts(entry);
      return after === undefined
        ? lineWords(format, before)
        : [
            lineWords(format, before.trimEnd()),
            before.endsWith(' ') ? ' ' : '',
            after.startsWith(' ') ? ' ' : '',
            lineWords(format, after.trimStart()),
          ].join('');
    }
    case 'step':
      return joined(
        entry.action,
        entry.subject,
        [endOf(words, entry), entry.failed].filter(Boolean).join(andFailed),
        linesSaid(entry, count),
      );
    case 'turn':
      return joined(
        turnSaid(words, entry),
        ...(entry.parts ?? []).map((part) => joined(part.text, linesSaid(part, count))),
      );
    case 'asked':
      return askedSaid(format, entry);
    default:
      return '';
  }
}
