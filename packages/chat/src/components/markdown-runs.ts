import type { BlockKind } from './markdown-structure.ts';

// Forms that a paragraph has only beside another block: pairs one below the other, and the title of a list. The cut decides
// this when the next block starts, so a paragraph draws one time and never again. Until then the first letters of the next
// block wait: at most the name of a pair, or the sign of a list.

/**
 * - `pair`: "**Name:** value" or "**Name** — value", with another one before or after it.
 * - `head`: "**Not tested:**" directly before a list.
 * - `summary`: "**TL;DR:** …" as the first paragraph of the text.
 */
export type RunForm = 'pair' | 'head' | 'summary';
/** How much room the names of the pairs need. The first two decide it, because the next ones are not known yet. */
export type NameRoom = 'short' | 'middle' | 'long';

export interface Run {
  form?: RunForm;
  names?: NameRoom;
}

/** "**Name:** value", "**Name**: value" and "**Name** — value". A name with a colon in it is often a time or a sentence. */
const pair = /^\*\*([^*\n:]{2,40})(?:(?::\*\*|\*\*:)|\*\*[ \t]+[—–])[ \t]+\S/;
/** All starts of a line that can still become a pair */
const pairStart =
  /^(?:\*{0,2}|\*\*[^*\n:]{1,40}(?::?\*{0,2}|\*\*:)[ \t]*|\*\*[^*\n:]{2,40}\*\*[ \t]+[—–][ \t]*)$/;
/** "1. Read" is a step, and a date is an event. */
const noName = /^\s*(?:\d+[.)]|\d{4}-\d\d)/;
const listStart = /^ {0,3}(?:(?:[-+*]|\d{1,9}[.)]?)?[ \t]*|([-*])(?:[ \t]*\1)+[ \t]*)$/;
const summaries: ReadonlySet<string> = new Set([
  'tl;dr',
  'tldr',
  'summary',
  'result',
  'in short',
  'bottom line',
]);

export const headTones: Readonly<Record<string, 'success' | 'warning'>> = {
  verified: 'success',
  tested: 'success',
  'not verified': 'warning',
  unverified: 'warning',
  'not tested': 'warning',
  untested: 'warning',
  'not run': 'warning',
  'still open': 'warning',
  blocked: 'warning',
};
const head = /^\*\*([a-z ]{6,14})(?::\*\*|\*\*:?)[ \t]*$/i;

/** The tone of a line such as "**Not tested:**" */
export function headTone(source: string): 'success' | 'warning' | undefined {
  const name = head.exec(source)?.[1]?.trim().toLowerCase() ?? '';
  return Object.hasOwn(headTones, name) ? headTones[name] : undefined;
}

function nameOf(source: string): string | undefined {
  const name = pair.exec(source)?.[1];
  return name === undefined || noName.test(name) ? undefined : name.trim();
}

export const roomOf = (names: readonly string[]): NameRoom => {
  const longest = names.reduce((most, name) => Math.max(most, name.length), 0);
  return longest < 9 ? 'short' : longest < 18 ? 'middle' : 'long';
};

/** The start of a line that a command printed: a commit, a number or a date */
export const logLead = /^(?:(?=[a-f]*\d)[\da-f]{7,40}|\d[\d,.:-]{0,40})[ \t]+\S/;
const logStart = /^(?:[\da-f]{0,40}|\d[\d,.:-]{0,40})[ \t]*$/;

/**
 * The last line of a paragraph that grows can still become a line as the ones above it. It waits, so it does not first stand
 * in the line above.
 */
export function isUnsureLine(paragraph: string): boolean {
  const end = paragraph.lastIndexOf('\n');
  if (end === -1) return false;
  const [first = ''] = paragraph.split('\n', 1);
  const last = paragraph.slice(end + 1);
  const isSame =
    nameOf(first) !== undefined && pairStart.test(last)
      ? (line: string): boolean => nameOf(line) !== undefined
      : logLead.test(first) && logStart.test(last)
        ? (line: string): boolean => logLead.test(line)
        : undefined;
  return isSame !== undefined && paragraph.slice(0, end).split('\n').every(isSame);
}

const isSummary = (name: string | undefined, isFirst: boolean): boolean =>
  isFirst && name !== undefined && summaries.has(name.toLowerCase());

interface Paragraph {
  source: string;
  kind: string;
}

export interface Around {
  /** What the block before it became */
  before: Run | undefined;
  isFirst: boolean;
}

/** `next`: the first line of the next block, and its kind */
export function runOf(
  { source, kind }: Paragraph,
  { before, isFirst }: Around,
  next?: { line: string; kind: BlockKind },
): Run {
  if (kind !== 'text' || !source.startsWith('**')) return {};
  if (next?.kind === 'list' && headTone(source) !== undefined) return { form: 'head' };
  const name = nameOf(source);
  if (name === undefined) return {};
  if (isSummary(name, isFirst)) return source.includes('\n') ? {} : { form: 'summary' };
  if (before?.form === 'pair' && before.names) return { form: 'pair', names: before.names };
  const other = next?.kind === 'text' ? nameOf(next.line) : undefined;
  return other === undefined ? {} : { form: 'pair', names: roomOf([name, other]) };
}

/** Only the next block says what this one is. */
export function isWaiting({ source, kind }: Paragraph, { before, isFirst }: Around): boolean {
  if (kind !== 'text' || !source.startsWith('**')) return false;
  if (headTone(source) !== undefined) return true;
  const name = nameOf(source);
  return name !== undefined && before?.form !== 'pair' && !isSummary(name, isFirst);
}

/** The line can still become what the block before it waits for. */
export function isUnsure(before: Paragraph & Run, line: string): boolean {
  if (before.kind !== 'text') return false;
  if (headTone(before.source) !== undefined) return listStart.test(line);
  return nameOf(before.source) !== undefined && pairStart.test(line);
}
