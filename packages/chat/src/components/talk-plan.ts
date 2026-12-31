// The entries of a conversation as one flat list of pieces. Each piece is one element of the page: a paragraph of an
// answer, a step, the content of an open step. So the engine of the list can draw a part of a very long answer, or of an
// agent with hundreds of steps.
import type { ReactNode } from 'react';
import type { StepScale } from './step-lane.tsx';
import type { AnswerEntry, Entry, StepEntry, TurnEntry } from './talk-entries.ts';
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
  /** `live`: this is the turn that works now. `scaled`: the step has a place for its bar. */
  (
    | { kind: 'entry'; entry: Item | StepEntry; open: boolean; live?: boolean; scaled?: boolean }
    | { kind: 'below'; entry: StepEntry }
    | { kind: 'head'; entry: TurnEntry }
    | { kind: 'block'; entry: AnswerEntry; block: TextBlock; tail?: Tail | undefined }
    | { kind: 'detail'; entry: Item | StepEntry }
    | { kind: 'side'; side: Side; state: HistoryState }
    | { kind: 'slot'; node: ReactNode }
  );

/** An end of the history that the application can load. */
export type Side = 'older' | 'newer';
export type HistoryState = 'more' | 'loading' | 'failed';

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
  byId: ReadonlyMap<string, Item | StepEntry>;
}

export interface Words {
  cut: TextCut;
  tail?: Tail | undefined;
}

export interface PlanOptions<Item extends Entry> {
  entries: readonly Item[];
  /** The entries that are open. */
  open: Pick<ReadonlySet<string>, 'has'>;
  wordsOf: (entry: AnswerEntry) => Words;
  older?: HistoryState | undefined;
  newer?: HistoryState | undefined;
  /** Before the first entry, and after the last one. */
  start?: ReactNode;
  end?: ReactNode;
}

/** An entry that is a message of its own, or stands between the messages. */
const alone = (entry: Entry): boolean =>
  entry.kind === 'user' || (entry.kind === 'line' && entry.border === true);

function holderOf(piece: Piece): Holder {
  if (piece.kind === 'block') return 'words';
  if (piece.kind === 'head') return 'steps';
  return 'entry' in piece && piece.entry.kind === 'step' ? 'steps' : 'none';
}

/** The entries around a step, from the outside. They must be open, or the step is not in the page. */
export function around<Item extends Entry>(
  entries: readonly (Item | StepEntry)[],
  id: string,
): (Item | StepEntry)[] | undefined {
  for (const entry of entries) {
    if (entry.id === id) return [];
    const inside = 'steps' in entry && entry.steps ? around(entry.steps, id) : undefined;
    if (inside) return [entry, ...inside];
  }
  return undefined;
}

export const olderKey = ' older';
export const newerKey = ' newer';

const isNode = (node: ReactNode): boolean => node !== undefined && node !== null && node !== false;

/** The pieces of the last plan stay the same objects, so that they do not draw again. */
export function planner<Item extends Entry>(): (options: PlanOptions<Item>) => Plan<Item> {
  let last = new Map<string, Piece<Item>>();
  return ({ entries, open, wordsOf, older, newer, start, end }) => {
    const now = new Map<string, Piece<Item>>();
    const pieces: Piece<Item>[] = [];
    const messages: string[] = [];
    const boxes: string[] = [];
    const holders: Holder[] = [];
    const scales = new Map<string, StepScale>();
    const byId = new Map<string, Item | StepEntry>();
    let message = '';
    /** The one of the turn whose steps come now. */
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
        !starts && holder !== 'none' && holders[before] === holder && messages[before] === message;
      now.set(same.key, same);
      pieces.push(same);
      messages.push(message);
      holders.push(holder);
      const box = joins ? (boxes[before] ?? same.key) : same.key;
      boxes.push(box);
      if (scale && holder === 'steps') scales.set(box, scale);
    };
    const addSteps = (steps: readonly StepEntry[], depth: number): void => {
      for (const step of steps) addStep(step, depth);
    };
    const addStep = (step: StepEntry, depth: number): void => {
      const isOpen = open.has(step.id);
      byId.set(step.id, step);
      add({
        key: step.id,
        depth,
        kind: 'entry',
        entry: step,
        open: isOpen,
        ...(scale ? { scaled: true } : {}),
      });
      if (!isOpen) {
        if (step.below !== undefined && step.state === 'running')
          add({ key: `${step.id} below`, depth, kind: 'below', entry: step });
        return;
      }
      if (step.opens) add({ key: `${step.id} detail`, depth, kind: 'detail', entry: step });
      if (step.steps) addSteps(step.steps, depth + 1);
    };

    /** What is no entry stands between the messages. */
    const addAlone = (piece: Piece<Item>): void => {
      message = piece.key;
      isAlone = true;
      add(piece);
    };

    if (isNode(start)) addAlone({ key: ' start', depth: 0, kind: 'slot', node: start });
    if (older) addAlone({ key: olderKey, depth: 0, kind: 'side', side: 'older', state: older });
    // Two turns can run at the same time, and only the last one has a mark that moves.
    const working = entries.findLast((entry) => entry.kind === 'turn' && entry.state === 'running')?.id;
    for (const entry of entries) {
      byId.set(entry.id, entry);
      const own = alone(entry);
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
        const isOpen = open.has(entry.id);
        const live = entry.id === working ? { live: true } : {};
        add({ key: entry.id, depth: 0, kind: 'entry', entry, open: isOpen, ...live });
        if (!isOpen) continue;
        if ('opens' in entry && entry.opens)
          add({ key: `${entry.id} detail`, depth: 0, kind: 'detail', entry });
        if (entry.kind === 'turn') {
          ({ scale } = entry);
          if (scale && entry.head) add({ key: `${entry.id} head`, depth: 0, kind: 'head', entry });
          addSteps(entry.steps ?? [], 0);
          scale = undefined;
        }
      }
    }
    if (newer) addAlone({ key: newerKey, depth: 0, kind: 'side', side: 'newer', state: newer });
    if (isNode(end)) addAlone({ key: ' end', depth: 0, kind: 'slot', node: end });
    last = now;
    return { pieces, messages, boxes, holders, scales, byId };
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
  if (one.kind === 'detail') return two.kind === 'detail' && one.entry === two.entry;
  if (one.kind === 'side') return two.kind === 'side' && one.state === two.state;
  return two.kind === 'slot' && one.node === two.node;
}
