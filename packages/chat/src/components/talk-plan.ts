// The entries of a conversation as one flat list of pieces. Each piece is one element of the page: a paragraph of an
// answer, a step, the content of an open step. So the engine of the list can draw a part of a very long answer, or of an
// agent with hundreds of steps.
import type { ReactNode } from 'react';
import type { StepScale } from './step-lane.tsx';
import type {
  AnswerEntry,
  Entry,
  IncomingEntry,
  InnerEntry,
  StepEntry,
  TurnEntry,
  UserEntry,
} from './talk-entries.ts';
import type { TextBlock, TextCut } from './text-format.ts';

/** The last block of an answer that grows. It changes without a new plan. */
export interface Tail {
  read: () => TextBlock;
  watch: (change: () => void) => () => void;
}

export type Piece<Item extends Entry = Entry> = {
  key: string;
  /** Steps in a step stand below it, one level deeper. */
  depth: number;
} &
  /** `live`: this is the turn that works now. `scaled`: the step has a place for its bar. `inner`: it stands between steps. */
  (
    | {
        kind: 'entry';
        entry: Item | InnerEntry;
        open: boolean;
        live?: boolean;
        scaled?: boolean;
        inner?: boolean;
      }
    | { kind: 'below'; entry: StepEntry }
    | { kind: 'head'; entry: TurnEntry }
    | { kind: 'block'; entry: AnswerEntry; block: TextBlock; tail?: Tail | undefined }
    | { kind: 'detail'; entry: Item | InnerEntry; inner?: boolean }
    /** The end of many steps, with a button that closes them. */
    | { kind: 'less'; entry: Item | InnerEntry }
    | { kind: 'side'; side: Side; state: HistoryState; words: string | undefined }
    | { kind: 'slot'; node: ReactNode }
  );

/** An end of the history that the application can load. */
export type Side = 'older' | 'newer';
export type HistoryState = 'more' | 'loading' | 'failed';
/** The line at an end, with the words of the application. */
export interface SideLine {
  state: HistoryState;
  words: string | undefined;
}

/** The box around some pieces: the words of an answer, a list of steps, or none. */
export type Holder = 'words' | 'steps' | 'none';

export interface Plan<Item extends Entry = Entry> {
  pieces: readonly Piece<Item>[];
  /** For each piece: the key of its message, or of itself if it is the message. */
  messages: readonly string[];
  /** For each piece: the key and the kind of the box around it. */
  boxes: readonly string[];
  holders: readonly Holder[];
  /** The scale of a box with steps, by the key of the box. */
  scales: ReadonlyMap<string, StepScale>;
  /** The entries, and also the steps that are in view, by their id. */
  byId: ReadonlyMap<string, Item | InnerEntry>;
}

export interface Words {
  cut: TextCut;
  tail?: Tail | undefined;
}

export interface PlanOptions<Item extends Entry> {
  entries: readonly Item[];
  isOpen: (entry: Entry) => boolean;
  wordsOf: (entry: AnswerEntry) => Words;
  older?: SideLine | undefined;
  newer?: SideLine | undefined;
  /** Before the first entry, and after the last one. */
  start?: ReactNode;
  end?: ReactNode;
}

/** A message of the person or of a different sender: it has a card of its own. */
export const isCard = (entry: Entry): entry is UserEntry | IncomingEntry =>
  entry.kind === 'user' || entry.kind === 'incoming';

/** An entry that is a message of its own, or stands between the messages. */
export const standsAlone = (entry: Entry): boolean =>
  isCard(entry) || (entry.kind === 'line' && entry.border === true);

/** A question with its answer is a line as a step. */
export const isRow = ({ kind }: Entry): boolean => kind === 'step' || kind === 'asked';

function holderOf(piece: Piece): Holder {
  if (piece.kind === 'block') return 'words';
  if (piece.kind === 'head' || piece.kind === 'less' || ('inner' in piece && piece.inner)) return 'steps';
  return 'entry' in piece && isRow(piece.entry) ? 'steps' : 'none';
}

/** The entries around a step, from the outside. They must be open, or the step is not in the page. */
export function around<Item extends Entry>(
  entries: readonly (Item | InnerEntry)[],
  id: string,
): (Item | InnerEntry)[] | undefined {
  for (const entry of entries) {
    if (entry.id === id) return [];
    const inside = 'steps' in entry && entry.steps ? around(entry.steps, id) : undefined;
    if (inside) return [entry, ...inside];
  }
  return undefined;
}

/** After more steps than this, the line that opened them is far away. */
const manySteps = 20;

export const olderKey = ' older';
export const newerKey = ' newer';

const isNode = (node: ReactNode): boolean => node !== undefined && node !== null && node !== false;

/**
 * A message has the name that it had in the last plan, also if its start comes later with an older page: with a new name, all of
 * its elements would be new ones, and a selection in it would go. The same for the boxes in it. `last` gets the new names.
 */
function keepNames(pieces: readonly Piece[], names: readonly string[], last: Map<string, string>): string[] {
  const kept: string[] = [];
  const used = new Set<string>();
  while (kept.length < names.length) {
    const from = kept.length;
    let end = from + 1;
    while (end < names.length && names[end] === names[from]) end += 1;
    let name = names[from] ?? '';
    for (let at = from; at < end; at += 1) {
      const old = last.get(pieces[at]?.key ?? '');
      if (old === undefined || used.has(old)) continue;
      name = old;
      break;
    }
    // An entry can go to a different message, and its name can be the one of the old one.
    if (used.has(name)) name = `${name} ${String(from)}`;
    used.add(name);
    while (kept.length < end) kept.push(name);
  }
  last.clear();
  for (const [at, { key }] of pieces.entries()) last.set(key, kept[at] ?? key);
  return kept;
}

/** The pieces of the last plan stay the same objects, so that they do not draw again. */
export function planner<Item extends Entry>(): (options: PlanOptions<Item>) => Plan<Item> {
  let last = new Map<string, Piece<Item>>();
  const lastMessages = new Map<string, string>();
  const lastBoxes = new Map<string, string>();
  return ({ entries, isOpen, wordsOf, older, newer, start, end }) => {
    const now = new Map<string, Piece<Item>>();
    const pieces: Piece<Item>[] = [];
    const messages: string[] = [];
    const boxes: string[] = [];
    const holders: Holder[] = [];
    const owners: string[] = [];
    /** The scale of each piece that is in a list with bars */
    const scaled: [index: number, scale: StepScale][] = [];
    const byId = new Map<string, Item | InnerEntry>();
    let message = '';
    /** The turn whose steps come now, and its scale. */
    let owner = '';
    let scale: StepScale | undefined;
    /** The next entry starts a new message. */
    let isAlone = true;

    /** With `starts`, it never joins the box before it. */
    const add = (piece: Piece<Item>, starts = false): void => {
      const old = last.get(piece.key);
      const same = old !== undefined && samePiece(old, piece) ? old : piece;
      const holder = holderOf(same);
      const before = pieces.length - 1;
      // Each answer has a box of its own, so there is more space between two of them than between two paragraphs.
      const joins =
        !starts &&
        holder !== 'none' &&
        holders[before] === holder &&
        owners[before] === owner &&
        messages[before] === message;
      now.set(same.key, same);
      pieces.push(same);
      messages.push(message);
      holders.push(holder);
      owners.push(owner);
      const box = joins ? (boxes[before] ?? same.key) : same.key;
      boxes.push(box);
      if (scale && holder === 'steps') scaled.push([pieces.length - 1, scale]);
    };
    const addInner = (inner: readonly InnerEntry[], depth: number): void => {
      for (const entry of inner) {
        if (entry.kind === 'step') addStep(entry, depth);
        else addOther(entry, depth);
      }
    };
    const addStep = (step: StepEntry, depth: number): void => {
      const open = isOpen(step);
      byId.set(step.id, step);
      add({ key: step.id, depth, kind: 'entry', entry: step, open, ...(scale ? { scaled: true } : {}) });
      if (open) {
        if (step.opens) add({ key: `${step.id} detail`, depth, kind: 'detail', entry: step });
        addInner(step.steps ?? [], depth + 1);
      } else if (step.below !== undefined && step.state === 'running')
        add({ key: `${step.id} below`, depth, kind: 'below', entry: step });
    };
    /** Words, a turn or a part of the application between the steps */
    const addOther = (entry: Exclude<InnerEntry, StepEntry>, depth: number): void => {
      const open = isOpen(entry);
      byId.set(entry.id, entry);
      add({ key: entry.id, depth, kind: 'entry', entry, open, inner: true });
      if (!open) return;
      if ('opens' in entry && entry.opens)
        add({ key: `${entry.id} detail`, depth, kind: 'detail', entry, inner: true });
      if (entry.kind === 'turn') addInner(entry.steps ?? [], depth + 1);
    };

    /** What is no entry stands between the messages. */
    const addAlone = (piece: Piece<Item>): void => {
      message = piece.key;
      isAlone = true;
      add(piece);
    };

    if (isNode(start)) addAlone({ key: ' start', depth: 0, kind: 'slot', node: start });
    if (older) addAlone({ key: olderKey, depth: 0, kind: 'side', side: 'older', ...older });
    // Two turns can run at the same time, and only the last one has a mark that moves.
    const working = entries.findLast((entry) => entry.kind === 'turn' && entry.state === 'running')?.id;
    for (const entry of entries) {
      byId.set(entry.id, entry);
      const own = standsAlone(entry);
      if (own || isAlone) message = entry.id;
      // The line with the result ends a message.
      isAlone = own || entry.kind === 'turn';
      if (entry.kind === 'answer') {
        const { cut, tail } = wordsOf(entry);
        const { blocks } = cut;
        for (const [at, block] of blocks.entries())
          add(
            {
              key: `${entry.id} ${String(at)}`,
              depth: 0,
              kind: 'block',
              entry,
              block,
              ...(tail && at === blocks.length - 1 ? { tail } : {}),
            },
            at === 0,
          );
      } else if (entry.kind === 'step') addStep(entry, 0);
      else {
        const open = isOpen(entry);
        const live = entry.id === working ? { live: true } : {};
        add({ key: entry.id, depth: 0, kind: 'entry', entry, open, ...live });
        if (!open) continue;
        if ('opens' in entry && entry.opens)
          add({ key: `${entry.id} detail`, depth: 0, kind: 'detail', entry });
        if (entry.kind === 'turn') {
          owner = entry.id;
          ({ scale } = entry);
          if (scale && entry.head) add({ key: `${entry.id} head`, depth: 0, kind: 'head', entry });
          const before = pieces.length;
          addInner(entry.steps ?? [], 0);
          if (pieces.length - before > manySteps)
            add({ key: `${entry.id} less`, depth: 0, kind: 'less', entry });
          owner = '';
          scale = undefined;
        }
      }
    }
    if (newer) addAlone({ key: newerKey, depth: 0, kind: 'side', side: 'newer', ...newer });
    if (isNode(end)) addAlone({ key: ' end', depth: 0, kind: 'slot', node: end });
    last = now;
    const boxNames = keepNames(pieces, boxes, lastBoxes);
    return {
      pieces,
      messages: keepNames(pieces, messages, lastMessages),
      boxes: boxNames,
      holders,
      scales: new Map(scaled.map(([at, own]) => [boxNames[at] ?? '', own])),
      byId,
    };
  };
}

function samePiece(one: Piece, two: Piece): boolean {
  if (one.depth !== two.depth) return false;
  if (one.kind === 'entry')
    return (
      two.kind === 'entry' &&
      one.entry === two.entry &&
      one.open === two.open &&
      one.live === two.live &&
      one.scaled === two.scaled
    );
  if (one.kind === 'below') return two.kind === 'below' && one.entry === two.entry;
  if (one.kind === 'head') return two.kind === 'head' && one.entry === two.entry;
  if (one.kind === 'block') return two.kind === 'block' && one.block === two.block && one.tail === two.tail;
  if (one.kind === 'less') return two.kind === 'less' && one.entry === two.entry;
  if (one.kind === 'detail') return two.kind === 'detail' && one.entry === two.entry;
  if (one.kind === 'side') return two.kind === 'side' && one.state === two.state && one.words === two.words;
  return two.kind === 'slot' && one.node === two.node;
}
