import type { Moment, TextSource, Tone } from '@nodaic/ui';

// A conversation is a list of these. All of them are data, so an application needs no element, no memo and no list of its
// own. `Conversation` compares them, and draws only what is new and near the view.

interface EntryBase {
  /** The same for the same entry in each new list. */
  id: string;
}

/** One action that helps now, for example "Try again". */
export interface EntryFix {
  value: string;
  label: string;
}

export interface EntryFile {
  id: string;
  name: string;
  /** For example the size. */
  detail?: string | undefined;
}

/** What the person wrote. */
export interface UserEntry extends EntryBase {
  kind: 'user';
  text: string;
  time?: Moment | undefined;
  files?: readonly EntryFile[] | undefined;
  /** Without it, the message arrived. */
  state?: 'sending' | 'failed' | undefined;
  /** Below the text, for example "Not delivered". */
  note?: string | undefined;
  fix?: EntryFix | undefined;
  /** The text is only the start of the message. The part has a button for all of it, and `onOpen` gets the entry. */
  shortened?: boolean | undefined;
}

/** Words of the assistant. */
export interface AnswerEntry extends EntryBase {
  kind: 'answer';
  /** A source draws a text that grows without a new list: see `createTexts`. */
  text: string | TextSource;
}

export type StepState = 'waiting' | 'running' | 'done' | 'failed' | 'stopped';

/** One thing that the assistant did: a command, a file, a thought, an agent with steps of its own. */
export interface StepEntry extends EntryBase {
  kind: 'step';
  /** What it does, in one or two words: "Run", "Read". */
  action: string;
  /** With what: a command, a path, a title. */
  subject?: string | undefined;
  /** The subject is a command or a name in code. */
  code?: boolean | undefined;
  /** The subject is the path of a file. Its name stays in view when there is no room for the path. */
  file?: boolean | undefined;
  /** Without it, the step is done. */
  state?: StepState | undefined;
  /** In a few words: "Exit 1", "24 lines". */
  result?: string | undefined;
  tone?: Tone | undefined;
  /** How long it took, in milliseconds. */
  took?: number | undefined;
  /** When it started, while it runs. */
  since?: Moment | undefined;
  /** It opens, and `detail` of the conversation gives the content. */
  opens?: boolean | undefined;
  /** The steps in it, for example of an agent, or of a group "Read 38 files". It opens, and they come below it. */
  steps?: readonly StepEntry[] | undefined;
}

/** One fact of a turn: "214 tests pass". */
export interface TurnPart {
  id: string;
  text: string;
  tone?: Tone | undefined;
  /** Lines of changed files. */
  added?: number | undefined;
  removed?: number | undefined;
  /** It is a button, and `onPress` gets it. */
  opens?: boolean | undefined;
}

/** The one line with the result of a turn. */
export interface TurnEntry extends EntryBase {
  kind: 'turn';
  /** The first words: "18 min, 4 steps". They open the steps. */
  text: string;
  state?: StepState | undefined;
  parts?: readonly TurnPart[] | undefined;
  time?: Moment | undefined;
  steps?: readonly StepEntry[] | undefined;
  /** Why it ended early, and what still works. */
  note?: string | undefined;
  fix?: EntryFix | undefined;
}

/** A question of the assistant that has its answer. One that waits stands above the message field. */
export interface AskedEntry extends EntryBase {
  kind: 'asked';
  question: string;
  answer: string;
  opens?: boolean | undefined;
}

/** News, or a border: "Since you left", "The start of this conversation". */
export interface LineEntry extends EntryBase {
  kind: 'line';
  text: string;
  tone?: Tone | undefined;
  /** It is a border with a line over the complete width. */
  border?: boolean | undefined;
  time?: Moment | undefined;
  opens?: boolean | undefined;
  fix?: EntryFix | undefined;
}

/** Something that only the application knows. `own` of the conversation draws it. Add your own fields to this type. */
export interface OwnEntry extends EntryBase {
  kind: 'own';
  /** The height that it can have, in pixels. A good guess gives a calm scroll bar. */
  height?: number | undefined;
}

export type Entry = UserEntry | AnswerEntry | StepEntry | TurnEntry | AskedEntry | LineEntry | OwnEntry;

function sameValue(one: unknown, two: unknown): boolean {
  if (Object.is(one, two)) return true;
  if (Array.isArray(one) && Array.isArray(two))
    return one.length === two.length && one.every((value, at) => sameValue(value, two[at]));
  if (one instanceof Date && two instanceof Date) return one.getTime() === two.getTime();
  return isPlain(one) && isPlain(two) && sameFields(one, two);
}

function isPlain(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype;
}

function sameFields(one: Record<string, unknown>, two: Record<string, unknown>): boolean {
  const names = Object.keys(one);
  return names.length === Object.keys(two).length && names.every((name) => sameValue(one[name], two[name]));
}

/** The new list with the old object for each entry that has the same content, so that only real changes draw again. */
export function keepSame<Item extends { id: string }>(
  last: ReadonlyMap<string, Item>,
  next: readonly Item[],
): Item[] {
  return next.map((entry) => {
    const old = last.get(entry.id);
    return old !== undefined && sameValue(old, entry) ? old : entry;
  });
}
