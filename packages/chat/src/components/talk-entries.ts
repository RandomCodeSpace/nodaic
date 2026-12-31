import type { Moment, TextSource, Tone } from '@nodaic/ui';
import type { ReactElement } from 'react';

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
  /** The address of the picture, if it is one. Only an address that you trust: the browser loads it at once. */
  picture?: string | undefined;
  /** The size of the picture in pixels. With both, it has its form before it is there. */
  width?: number | undefined;
  height?: number | undefined;
  /** A press on the picture is an action with the id of the file. Without it, the conversation shows the picture large. */
  opens?: boolean | undefined;
}

/** What the person wrote. */
export interface UserEntry extends EntryBase {
  kind: 'user';
  text: string;
  /** When it was sent. It stands beside the actions. */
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
  /** Words of the answer with a mark, for example a claim without a proof. A press on them is an action with this id. */
  marks?: readonly AnswerMark[] | undefined;
}

export interface AnswerMark {
  id: string;
  /** The words as a person sees them, in one paragraph of the answer. */
  words: string;
}

export type StepState = 'waiting' | 'running' | 'done' | 'failed' | 'stopped';

/** One thing that the assistant did: a command, a file, a thought, an agent with steps of its own. */
export interface StepEntry extends EntryBase {
  kind: 'step';
  /** One of the icons of `@nodaic/ui`. Without it, the step has a point. */
  icon?: ReactElement | undefined;
  /** What it does, in one or two words: "Ran", "Read". */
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
  /** When it started. While it runs, its time counts from here. */
  since?: Moment | undefined;
  /** Shows at the start of the line when it started. All steps of a list have it, or none. */
  clock?: boolean | undefined;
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

/** The one line of a turn: what it does now, and later its result. It opens the steps. */
export interface TurnEntry extends EntryBase {
  kind: 'turn';
  /** While it runs, what it does now: "Runs the tests". Later, more words about the result, or none. */
  text?: string | undefined;
  /** Without it, the turn is done. */
  state?: StepState | undefined;
  /** In place of the word for the state, for example "Interrupted". */
  stateLabel?: string | undefined;
  tone?: Tone | undefined;
  /** How long it took, in milliseconds. */
  took?: number | undefined;
  /** When it started, while it runs. */
  since?: Moment | undefined;
  parts?: readonly TurnPart[] | undefined;
  /** When it ended. It stands beside the actions. */
  time?: Moment | undefined;
  /** It opens, and `detail` of the conversation gives the content. The steps come below it. */
  opens?: boolean | undefined;
  steps?: readonly StepEntry[] | undefined;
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
  icon?: ReactElement | undefined;
  tone?: Tone | undefined;
  /** It is a border with a line over the complete width. */
  border?: boolean | undefined;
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
