import type { Moment, TextSource, Tone } from '@nodaic/ui';
import type { PictureFile } from '@nodaic/ui/internal';
import type { ReactElement } from 'react';
import type { StepHead, StepScale } from './step-lane.tsx';

// A conversation is a list of these. All of them are data, so an application needs no element, no memo and no list of its
// own. `Conversation` compares them, and draws only what is new and near the view.

interface EntryBase {
  /** The same for the same entry in each new list. */
  id: string;
  /**
   * What a screen reader calls it, if the usual name is wrong or says too little: "Message of a program" for words that no
   * person wrote. The button of its menu has the name too.
   */
  label?: string | undefined;
}

/** One action that helps now, for example "Try again". */
export interface EntryFix {
  value: string;
  label: string;
}

/**
 * A file of a message. The view in a `ViewerPlace` shows `fileName`, `facts`, `original` and `download` of a picture in its head.
 * Without them, it has the `name` and the `detail`.
 */
export interface EntryFile extends PictureFile {
  id: string;
  name: string;
  /** For example the size. */
  detail?: string | undefined;
  /** The address of the picture, if it is one. Only an address that you trust: the browser loads it at once. */
  picture?: string | undefined;
  /**
   * The address of a file that is no picture. A press is still the action with the id of the file, but a person can also open a
   * new tab or copy the link. Without `onAction`, the browser goes there.
   */
  href?: string | undefined;
  /** The size of the picture in pixels. With both, it has its form before it is there. */
  width?: number | undefined;
  height?: number | undefined;
  /**
   * A press on the picture is an action with the id of the file. Without it, the conversation shows the picture large, with the
   * other ones of the message before and after it. For a file that is no picture and has no `href`, `false` says that nobody
   * can open it: it is a text then, and not a button.
   */
  opens?: boolean | undefined;
  /** The color of `detail`, for example `warning` for "Too large to read". */
  tone?: Tone | undefined;
}

interface MessageBase extends EntryBase {
  text: string;
  files?: readonly EntryFile[] | undefined;
  /** Without it, the message arrived. */
  state?: 'sending' | 'failed' | undefined;
  /** Below the text, for example "Not delivered". */
  note?: string | undefined;
  fix?: EntryFix | undefined;
  /** The text is only the start of the message. A button asks for all of it: the action `showAll`. */
  shortened?: boolean | undefined;
}

/** What the person wrote. */
export interface UserEntry extends MessageBase {
  kind: 'user';
  /** When it was sent. It stands beside the actions. */
  time?: Moment | undefined;
}

/** Who wrote an `incoming` message, for example an agent, a different conversation or a service. */
export interface EntrySender {
  name: string;
  /** An icon of `@nodaic/ui`, or a different `<svg>`. It stands before the name. */
  icon?: ReactElement | undefined;
  /** The name is a button. A press on it is the action `sender`. */
  opens?: boolean | undefined;
  /** The address of the sender, so that a person can also open it in a new tab. A normal press is the action `sender`. */
  href?: string | undefined;
}

/** A message that comes into the conversation from somebody else than the person and the assistant. */
export interface IncomingEntry extends MessageBase {
  kind: 'incoming';
  /** It stands in the first line of the text. A screen reader says it as the name of the message. */
  sender: EntrySender;
  /** When it came. It stands at the end of the text. */
  time?: Moment | undefined;
  /** After the time, for example "waits for the next step". */
  detail?: string | undefined;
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

/** When a step was at work, as a bar in its row. The turn gives the `scale`. */
export interface StepBar {
  /** Its start: the time from the start of the scale, in milliseconds. */
  at: number;
  /** Its length, in milliseconds. Without it, a step that runs goes to the end of the scale, and all others are a point. */
  took?: number | undefined;
  /** The color, if it is not the one of the state, for example `success` for a step that changed files. */
  tone?: Tone | undefined;
}

/** One thing that the assistant did: a command, a file, a thought, an agent with steps of its own. */
export interface StepEntry extends EntryBase {
  kind: 'step';
  /** An icon of `@nodaic/ui`, or a different `<svg>`. Without it, the step has a point. */
  icon?: ReactElement | undefined;
  /** What it does, in one or two words: "Ran", "Read". */
  action: string;
  /** With what: a command, a path, a title. */
  subject?: string | undefined;
  /** The subject is a command or a name in code. */
  code?: boolean | undefined;
  /** The subject is the path of a file. Its name stays in view when there is no room for the path. */
  file?: boolean | undefined;
  /** The subject is a button of its own, for example to open the file. A press on it is the action `subject`. */
  subjectOpens?: boolean | undefined;
  /** The address of the subject, so that a person can also open it in a new tab. A normal press is the action `subject`. */
  subjectHref?: string | undefined;
  /** More about the subject when the pointer rests on it, for example the complete path. */
  subjectTitle?: string | undefined;
  /** It is quieter than the others, for example a thought. */
  quiet?: boolean | undefined;
  /** Without it, the step is done. */
  state?: StepState | undefined;
  /** In a few words: "Exit 1", "24 lines". */
  result?: string | undefined;
  tone?: Tone | undefined;
  /** What failed in it, after the result, for example "1 failed" after "14 passed". It is red. */
  failed?: string | undefined;
  /** Lines of changed files. They stand at the end of the result, in green and red. */
  added?: number | undefined;
  removed?: number | undefined;
  /** How long it took, in milliseconds. */
  took?: number | undefined;
  bar?: StepBar | undefined;
  /** When it started. While it runs, its time counts from here. */
  since?: Moment | undefined;
  /** Shows at the start of the line when it started. All steps of a list have it, or none. */
  clock?: boolean | undefined;
  /** It opens, and `detail` of the conversation gives the content. */
  opens?: boolean | undefined;
  /** It is open until the person closes it. */
  open?: boolean | undefined;
  /**
   * While it runs and is closed, one line below it, for example a word of progress. Of a source, it is the last line, for
   * example of the output of a command. A new line draws no component.
   */
  below?: string | TextSource | undefined;
  /** The steps in it, for example of an agent, or of a group "Read 38 files". It opens, and they come below it. */
  steps?: readonly InnerEntry[] | undefined;
}

/**
 * What can stand between steps: a `line` for some quiet words or a remark, a `turn` in a line for several turns, and an `own`
 * entry of the application.
 */
export type InnerEntry = StepEntry | LineEntry | TurnEntry | OwnEntry;

/** One fact of a turn: "214 tests pass". */
export interface TurnPart {
  id: string;
  text: string;
  tone?: Tone | undefined;
  /** Lines of changed files. */
  added?: number | undefined;
  removed?: number | undefined;
  /** It is a button. A press on it is an action with the id of the part. */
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
  /** It is open until the person closes it. */
  open?: boolean | undefined;
  steps?: readonly InnerEntry[] | undefined;
  /** The steps show when they were at work: give each one a `bar`. A turn in a turn has the scale around it. */
  scale?: StepScale | undefined;
  /** A line above the steps, with the ends of the scale above the bars. */
  head?: StepHead | undefined;
}

/** A question of the assistant that has its answer. One that waits stands above the message field. */
export interface AskedEntry extends EntryBase {
  kind: 'asked';
  /** It can have code, bold words and links in the form of the answers. */
  question: string;
  /** The words of the person, exactly as they are. */
  answer: string;
  /** The color of the answer, for example `danger` for "Declined". */
  tone?: Tone | undefined;
  /** Who asked, if it was not the assistant of this conversation. It stands before the question. */
  by?: string | undefined;
  opens?: boolean | undefined;
}

/** News, or a border: "Since you left", "The start of this conversation". */
export interface LineEntry extends EntryBase {
  kind: 'line';
  /** With code, bold words and links in the form of the answers. A line that opens is a button, so there a link is only its words. */
  text: string;
  /** A moment that comes. The place `{time}` in `text` shows the time until then, and it counts: "Again in {time}". */
  until?: Moment | undefined;
  /** A screen reader says it as soon as it comes, for example a failure. It does not say each second of a count. */
  alert?: boolean | undefined;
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

export type Entry =
  | UserEntry
  | IncomingEntry
  | AnswerEntry
  | StepEntry
  | TurnEntry
  | AskedEntry
  | LineEntry
  | OwnEntry;
