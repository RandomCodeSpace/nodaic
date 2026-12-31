'use client';

import { ArrowDownIcon, flash, useMenu, type ItemAction, type TextSource } from '@nodaic/ui';
import {
  announce,
  giveBarWidth,
  keepSame,
  nearMemory,
  focusCameByKey,
  rowAttribute,
  RowTools,
  useCountText,
  useLayoutEffect,
  useNearView,
  useScrollMark,
  watchClicks,
  watchInput,
  type NearMemory,
  type NearPlace,
  late,
  FindBar,
  type FindControl,
} from '@nodaic/ui/internal';
import {
  Fragment,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import { flushSync } from 'react-dom';
import { Over } from './conversation-over.tsx';
import type { ConversationRail } from './talk-rail.tsx';
import { useChatWords } from './words.tsx';
import type { Entry, InnerEntry, OwnEntry } from './talk-entries.ts';
import {
  alertText,
  closes,
  drawPiece,
  fullMoment,
  momentText,
  opens,
  Steps,
  type Drawing,
  type Touch,
} from './talk-views.tsx';
import { textOfAll, useCopyAll } from './talk-copy.ts';
import { nearOf, placeOf, Reader, type ConversationPlace } from './talk-place.ts';
import { isLong, startOf, type Voice } from './talk-said.ts';
import { focusOn, focusPiece, useStops } from './talk-stops.ts';
import { liveWords, wordsOf } from './talk-words.ts';
import { guessLines, plainText } from './plain-text.tsx';
import {
  around,
  newerKey,
  olderKey,
  planner,
  type HistoryState,
  type Piece,
  type Plan,
  type Side,
} from './talk-plan.ts';
import type { TextFormat } from './text-format.ts';
import { useMarks, type Found } from './use-talk-marks.ts';

const rails = late(() => import('./talk-rail.tsx'));

export interface GoToOptions {
  to?: 'start' | 'middle';
  /** The entry lights up for a moment, so that a person sees where they are. `false`: it does not. */
  light?: boolean;
}

export interface ConversationControl {
  toEnd: () => void;
  /**
   * Goes to an entry, also to a step in a turn that is closed: it opens the turn. `false`: the list does not have it. Load
   * its part of the history, and call it again.
   */
  goTo: (id: string, options?: GoToOptions) => boolean;
  /** Opens an entry, or closes it with `false`. */
  open: (id: string, open?: boolean) => void;
  /**
   * Where the reader is now, also while the list moves. Keep it, for example when the page goes away, and give it to `place`
   * at the next visit.
   */
  place: () => ConversationPlace;
  /** Opens the search, for example for a command of your application. Its keys do the same. */
  openFind: () => void;
  /**
   * Looks for a text in all entries, marks each place, and goes to the next one. An empty text ends it. Until then, the list
   * loads all older and newer entries with `onLoad`.
   */
  find: (text: string) => Found;
  /** Goes to the next place, or to the one before it. */
  findNext: (by: 1 | -1) => Found;
}

/** An end of the history that is not complete. */
export interface History {
  /** `more`: there is more, and `onLoad` can load it. Without a history, the list is complete. */
  state: HistoryState;
  /** The reader comes near this end, or looks for a text. The list calls it one time for each `more`. */
  onLoad: () => void;
}

/** What the person opened (`true`) or closed, by the id of the entry */
export type OpenEntries = Readonly<Record<string, boolean>>;

export interface ConversationMemory {
  name: string;
  /** The list asks one time, before its first picture. */
  read: () => OpenEntries | undefined;
  /** After each press that opens or closes an entry */
  write: (open: OpenEntries) => void;
}

export interface ActionPlace {
  /** The button or the row of the press. A row can go out of the page later. */
  target: HTMLElement | null;
}

export interface ConversationProps<Item extends Entry = Entry> {
  /** What was said and done, from old to new. Data only: the list finds out what is new, and draws only that. */
  entries: readonly Item[];
  /** The form of the answers, for example `markdown`. Without it, they are plain words. */
  format?: TextFormat | undefined;
  /** The form of the words of a person, for example `markdownWith({ lineBreaks: true })`. */
  userFormat?: TextFormat | undefined;
  /** Draws an entry of the kind `own`. It draws again when the entry has other values. */
  own?: ((entry: Extract<Item, OwnEntry>) => ReactNode) | undefined;
  /** The content of an open entry. It is asked only while the entry is open and near the view. */
  detail?: ((entry: Item | InnerEntry) => ReactNode) | undefined;
  /**
   * A press: the `value` of an action or a fix, or the `id` of a part of a turn or of a file. The third value has the element
   * of the press, for example to open a popover there.
   */
  onAction?: ((action: string, entry: Item | InnerEntry, place: ActionPlace) => void) | undefined;
  /** What a person can do with an entry, for example copy it. It is asked only when somebody wants to do something. */
  actions?: ((entry: Item | InnerEntry) => readonly ItemAction[]) | undefined;
  onOpenChange?: ((entry: Item | InnerEntry, open: boolean) => void) | undefined;
  older?: History | undefined;
  newer?: History | undefined;
  /**
   * A name for this conversation. The list then keeps its place and its open entries for the next visit. With `read` and
   * `write`, your application can keep the open entries for longer than the page.
   */
  memory?: string | ConversationMemory | undefined;
  /**
   * Where the list starts, if `memory` has no place of a visit. Without it, this is the end. If `entries` does not have the
   * entry yet, the list shows its end and goes to the place as soon as it has it, but not after the reader moved.
   */
  place?: ConversationPlace | undefined;
  /**
   * Thin marks at the side, one for each message of the person. A press goes to the message, and a card shows its start and
   * the start of its answer. They show in a long conversation with room beside the text, and never on a phone.
   */
  rail?: boolean | ConversationRail | undefined;
  /** Where the files of a message stand: before its words, or after them if the words say what the files are for. */
  filesAt?: 'start' | 'end' | undefined;
  /** What a screen reader hears without a press: each finished answer, or only what has `alert`. */
  says?: 'answers' | 'alerts' | undefined;
  /** Before the first entry. */
  start?: ReactNode;
  /** After the last entry. */
  end?: ReactNode;
  /** What stands below the list, for example a `Composer`. */
  dock?: ReactNode;
  /** A different view over the entries. The `dock` stays in use, and the list keeps its place. */
  over?: ReactNode;
  /** `full` uses the complete width of the place. Without it, the lines have the best length to read. */
  width?: 'full' | undefined;
  /**
   * The search of a browser finds only what is near the view. So the list has its own, and the same keys open it (Ctrl or
   * Cmd and F). `none`: the keys are for the browser. `openFind` of `control` works with both.
   */
  search?: 'keys' | 'none' | undefined;
  /** The name of the list for a screen reader. */
  label?: string | undefined;
  control?: Ref<ConversationControl> | undefined;
  onAtEndChange?: ((atEnd: boolean) => void) | undefined;
}

/** What a conversation keeps for the next visit. */
class Visit {
  readonly near: NearMemory;
  #place: ConversationPlace | undefined;
  /** What the person opened or closed. All others are as the application says. */
  #open: ReadonlyMap<string, boolean> = new Map();

  /** With the size of the last conversation, the first drawing is already the right one. */
  constructor(last: Visit | undefined) {
    this.near = nearMemory(last?.near);
  }
  get place(): ConversationPlace | undefined {
    return this.#place;
  }
  get open(): ReadonlyMap<string, boolean> {
    return this.#open;
  }
  keepPlace(place: ConversationPlace): void {
    this.#place = place;
  }
  keepOpen(open: ReadonlyMap<string, boolean>): void {
    this.#open = open;
  }
}

/** So many conversations keep their place. */
const visitsKept = 50;
const visits = new Map<string, Visit>();

function visitOf(memory: string | ConversationMemory | undefined): Visit {
  const last = [...visits.values()].at(-1);
  if (memory === undefined) return new Visit(last);
  const name = typeof memory === 'string' ? memory : memory.name;
  const known = visits.get(name);
  const visit = known ?? new Visit(last);
  if (!known && typeof memory !== 'string') visit.keepOpen(new Map(Object.entries(memory.read() ?? {})));
  // The newest one is at the end of the map.
  visits.delete(name);
  visits.set(name, visit);
  for (const old of visits.keys()) {
    if (visits.size <= visitsKept) break;
    visits.delete(old);
  }
  return visit;
}

/** No text is wider than this, if the list has not the complete width. */
const widest = 720;
/** A card has less room than the text of an answer. */
const cardPart = 0.8;

interface Look {
  format: TextFormat;
  userFormat: TextFormat;
  full: boolean;
  touch: boolean;
}

function guessOf<Item extends Entry>(
  piece: Piece<Item>,
  width: number,
  { format, userFormat, full, touch }: Look,
): number {
  const room = full ? width : Math.min(width, widest);
  if (piece.kind === 'block') return format.guess(piece.block, room);
  if (piece.kind === 'side') return 36;
  if (piece.kind === 'slot') return 80;
  if (piece.kind === 'detail') return 200;
  if (piece.kind === 'below') return 24;
  if (piece.kind === 'head') return 28;
  if (piece.kind === 'less') return 32;
  const entry: Entry = piece.entry;
  if (entry.kind === 'user') {
    let height = entry.files?.length ? 74 : 34;
    const isCut = isLong(entry.text) && !(piece.kind === 'entry' && piece.open);
    for (const block of wordsOf(userFormat, isCut ? startOf(entry.text) : entry.text).cut.blocks)
      height += userFormat.guess(block, room * cardPart);
    return height;
  }
  const line = width < 480 || touch ? 44 : piece.kind === 'entry' && piece.scaled ? 30 : 24;
  if (entry.kind === 'step') return line;
  if (entry.kind === 'asked')
    return line + 20 * (guessLines(`${entry.by ?? ''} ${entry.question} ${entry.answer}`, room - 24) - 1);
  if (entry.kind === 'own') return entry.height ?? 80;
  return 36;
}

/** The last message of the person before a piece. */
function ownBefore(pieces: readonly Piece[], end: number): string | undefined {
  for (let at = end - 1; at >= 0; at -= 1) {
    const piece = pieces[at];
    if (piece?.kind === 'entry' && piece.entry.kind === 'user') return piece.key;
  }
  return undefined;
}

const keyOf = (piece: { key: string }): string => piece.key;

const noOptions: ConversationRail = {};
const noEntries: ReadonlySet<string> = new Set();
/** The person says it, or the entry itself. */
const isOpenIn = (open: ReadonlyMap<string, boolean>, entry: Entry): boolean =>
  open.get(entry.id) ?? ('open' in entry && entry.open === true);

/** The elements of the pieces: the children of the boxes in each message, or what has no box. */
function elementsOf(body: HTMLElement): Element[] {
  const all: Element[] = [];
  for (const message of body.children) {
    if (!message.hasAttribute('data-talk-message')) all.push(message);
    else
      for (const box of message.children) {
        if (box.hasAttribute('data-talk-box')) all.push(...box.children);
        else all.push(box);
      }
  }
  return all;
}

/** The pieces in the page, in their messages and boxes. */
function drawPieces<Item extends Entry>(
  { pieces, messages, boxes, holders, scales }: Plan<Item>,
  first: number,
  end: number,
  drawing: Drawing<Item>,
  names: { answer: string; steps: string },
): ReactElement[] {
  const all: ReactElement[] = [];
  let at = first;
  while (at < end) {
    const message = messages[at] ?? '';
    const inMessage: ReactElement[] = [];
    while (at < end && messages[at] === message) {
      const box = boxes[at] ?? '';
      const holder = holders[at] ?? 'none';
      const inBox: ReactElement[] = [];
      let hasSteps = false;
      while (at < end && boxes[at] === box) {
        const piece = pieces[at];
        const element = piece && drawPiece(piece, drawing);
        if (element) inBox.push(element);
        hasSteps ||= piece !== undefined && !('entry' in piece && piece.entry.kind === 'asked');
        at += 1;
      }
      if (holder === 'none') inMessage.push(...inBox);
      else if (holder === 'words')
        inMessage.push(
          <div
            key={box}
            className="nd-talk-words nd-prose nd-flow nd"
            data-compact=""
            data-size="large"
            data-talk-box=""
          >
            {inBox}
          </div>,
        );
      else
        inMessage.push(
          <Steps key={box} scale={scales.get(box)} label={hasSteps ? names.steps : undefined}>
            {inBox}
          </Steps>,
        );
    }
    const [only] = inMessage;
    const piece = pieces[at - 1];
    const alone =
      piece?.kind === 'side' ||
      piece?.kind === 'slot' ||
      (piece?.kind === 'entry' && piece.key === message && inMessage.length === 1 && isBetween(piece.entry));
    if (alone && only) all.push(<Fragment key={message}>{only}</Fragment>);
    else {
      // The toolbar of an answer stands in the line of its turn, and comes when the pointer is on the answer.
      const turn = lineOf(pieces, messages, message, at);
      all.push(
        <article
          key={message}
          className="nd-talk-message nd"
          aria-label={names.answer}
          data-talk-message=""
          {...(turn !== undefined && drawing.menu && { [rowAttribute]: turn })}
        >
          {inMessage}
        </article>,
      );
    }
  }
  return all;
}

/** The line of the turn that ends this message, if it is one of the pieces in the page. */
function lineOf(
  pieces: readonly Piece[],
  messages: readonly string[],
  message: string,
  end: number,
): string | undefined {
  // Its open content can come after it.
  for (let at = end - 1; messages[at] === message; at -= 1) {
    const piece = pieces[at];
    if (piece?.kind === 'entry' && piece.entry.kind === 'turn') return piece.entry.id;
    if (piece?.kind === 'block') return undefined;
  }
  return undefined;
}

const isBetween = (entry: Entry): boolean =>
  entry.kind === 'user' || (entry.kind === 'line' && entry.border === true);

/**
 * A conversation with an assistant or an agent. Give it the entries as data, also thousands of them. It draws only what is
 * near the view, follows the end until the reader goes up, and never moves what the reader looks at.
 */
export function Conversation<Item extends Entry = Entry>({
  entries,
  format = plainText,
  userFormat = plainText,
  own,
  detail,
  actions,
  onAction,
  onOpenChange,
  older,
  newer,
  memory,
  place,
  rail = false,
  filesAt = 'start',
  says = 'answers',
  start,
  end,
  dock,
  over,
  width,
  search = 'keys',
  label,
  control,
  onAtEndChange,
}: ConversationProps<Item>): ReactElement {
  useScrollMark();
  useEffect(() => {
    watchClicks();
    watchInput();
  }, []);
  const words = useChatWords();
  const [visit] = useState(() => visitOf(memory));
  const [open, setOpen] = useState(visit.open);
  /** What only the search opened. It closes again at the end of the search. */
  const [found, setFound] = useState<ReadonlySet<string>>(noEntries);
  const isOpen = useCallback((entry: Entry) => found.has(entry.id) || isOpenIn(open, entry), [open, found]);
  /** The same as the state, but also between two pictures: an application can open two entries at once. */
  const foundNow = useRef(found);
  const isOpenNow = (entry: Entry): boolean => foundNow.current.has(entry.id) || isOpenIn(visit.open, entry);
  const keepFound = (now: ReadonlySet<string>): void => {
    foundNow.current = now;
    setFound(now);
  };
  const keepOpen = (changes: readonly (readonly [string, boolean])[]): void => {
    const now = new Map([...visit.open, ...changes]);
    visit.keepOpen(now);
    setOpen(now);
    if (typeof memory === 'object') memory.write(Object.fromEntries(now));
  };
  // A new object says that an answer has a new block.
  const [answers, setAnswers] = useState(() => ({ format, live: liveWords(format) }));
  if (answers.format !== format) setAnswers({ format, live: liveWords(format) });
  const { live } = answers;
  const menu = useMenu();
  const [plan] = useState(() => planner<Item>());

  // Only an entry with other values is a new one.
  const [kept, setKept] = useState(() => ({ given: entries, entries, byId: mapOf(entries) }));
  let list = kept.entries;
  if (kept.given !== entries) {
    list = keepSame(kept.byId, entries);
    const same = list.length === kept.entries.length && list.every((entry, at) => entry === kept.entries[at]);
    if (same) list = kept.entries;
    setKept({ given: entries, entries: list, byId: same ? kept.byId : mapOf(list) });
  }

  const { state: olderState } = older ?? {};
  const { state: newerState } = newer ?? {};
  const planned = useMemo(
    () =>
      plan({
        entries: list,
        isOpen,
        wordsOf: (entry) => answers.live.of(entry.text),
        older: olderState,
        newer: newerState,
        start,
        end,
      }),
    [plan, list, isOpen, answers, olderState, newerState, start, end],
  );

  // On a touch screen, no pointer brings the toolbar, so the lines have their buttons themselves.
  const isTouch = useSyncExternalStore(watchPointer, hasTouch, noTouch);
  const button = useRef<(atEnd: boolean) => void>(null);
  const railEnd = useRef<(atEnd: boolean) => void>(null);
  const endNow = useRef(true);
  const docked = useRef<HTMLDivElement>(null);
  const [{ startPlace, reader }] = useState(() => {
    const at = visit.place ?? place ?? 'end';
    const known = at === 'end' ? undefined : nearOf(planned.pieces, list, at);
    return {
      startPlace: known ?? ({ end: true } as const),
      reader: new Reader(at === 'end' || known ? undefined : at),
    };
  });
  const near = useNearView<Piece<Item>, HTMLElement>({
    items: planned.pieces,
    keyOf,
    guess: (piece, room) =>
      guessOf(piece, room, { format, userFormat, full: width === 'full', touch: isTouch }),
    follow: true,
    prints: true,
    start: startPlace,
    memory: visit.near,
    elements: elementsOf,
    // Older entries come in below their line, and the reader must not see them push the text away.
    loose: (key) => key === olderKey || key === newerKey,
    onAtEndChange: (atEnd) => {
      endNow.current = atEnd;
      button.current?.(atEnd);
      railEnd.current?.(atEnd);
      docked.current?.toggleAttribute('data-edge', !atEnd);
      if (atEnd) keepPlace();
      onAtEndChange?.(atEnd);
    },
    onRest: () => {
      keepPlace();
      stops.rested(near.control.inView()?.first);
    },
    onStop: (now) => keepPlace(now),
  });
  const { view, range } = near;
  const { first, end: last } = range;
  const placeNow = (now = near.control.place()): ConversationPlace | undefined =>
    reader.awaited ?? placeOf(latest.current.planned.pieces, now);
  const keepPlace = (now?: NearPlace): void => {
    const read = placeNow(now);
    // An empty list says nothing about the place.
    if (read !== undefined && latest.current.planned.pieces.length > 0) visit.keepPlace(read);
  };

  useEffect(() => {
    const sources = new Set<TextSource>();
    for (const entry of list as readonly Entry[])
      if (entry.kind === 'answer' && typeof entry.text !== 'string') sources.add(entry.text);
    live.watch(sources, {
      changed: () => setAnswers((now) => ({ ...now })),
      complete: (text) => {
        if (says === 'answers' && view.current) announce(view.current, text.slice(0, mostSaid));
      },
    });
  }, [live, list, view, says]);
  const told = useRef<ReadonlySet<string>>(undefined);
  useEffect(() => {
    const alerts = (list as readonly Entry[]).filter(
      (entry) => entry.kind === 'line' && entry.alert === true,
    );
    const { current: old } = told;
    told.current = new Set(alerts.map(({ id }) => id));
    // What was there from the start is no news.
    const news = old && alerts.findLast(({ id }) => !old.has(id));
    if (news?.kind === 'line' && view.current) announce(view.current, alertText(news, format));
  }, [list, view, format]);
  useEffect(() => () => live.stop(), [live]);

  const latest = useRef({ actions, onAction, planned });
  useLayoutEffect(() => {
    latest.current = { actions, onAction, planned };
  });
  const isComplete = older === undefined && newer === undefined && list.length > 0;
  useLayoutEffect(() => {
    const { awaited } = reader;
    if (!awaited) return;
    const to = nearOf(planned.pieces, list, awaited);
    // In a complete list, an entry that is not there is gone.
    if (to || isComplete) reader.endWait();
    // The jump draws, and React permits that only after this step. It is still before the picture.
    if (to) queueMicrotask(() => near.control.goTo(to.key, { to: spaceOf(near.body.current) - to.above }));
  }, [reader, planned, list, isComplete, near.control, near.body]);
  useEffect(() => {
    const { current: box } = view;
    if (!box || !reader.awaited) return undefined;
    const move = (): void => reader.endWait();
    const names = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const;
    for (const name of names) box.addEventListener(name, move, { passive: true, once: true });
    return () => {
      for (const name of names) box.removeEventListener(name, move);
    };
  }, [view, reader]);
  /** Opens the entries around this one. The page has it then. */
  const reveal = (id: string, itself = false, bySearch = false): void => {
    const all = [...(around<Item>(list, id) ?? [])];
    const target = itself ? planned.byId.get(id) : undefined;
    if (target) all.push(target);
    const closed = all.filter((entry) => !isOpenNow(entry));
    if (closed.length === 0) return;
    flushSync(() => {
      if (bySearch) keepFound(new Set([...foundNow.current, ...closed.map((entry) => entry.id)]));
      else keepOpen(closed.map((entry) => [entry.id, true]));
    });
    for (const entry of closed) onOpenChange?.(entry, true);
  };
  /** What is around the last hit stays open, because the person looks at it. */
  const endSearch = (id: string | undefined): void => {
    const opened = foundNow.current;
    if (opened.size === 0) return;
    const stay = new Set((id === undefined ? [] : (around<Item>(list, id) ?? [])).map((entry) => entry.id));
    if (id !== undefined) stay.add(id);
    const [left, gone] = [
      [...opened].filter((one) => stay.has(one)),
      [...opened].filter((one) => !stay.has(one)),
    ];
    if (left.length > 0) keepOpen(left.map((one) => [one, true]));
    keepFound(noEntries);
    for (const one of gone) {
      const entry = planned.byId.get(one);
      if (entry) onOpenChange?.(entry, false);
    }
  };
  const count = useCountText();
  const voice: Voice = { words, count, format, userFormat, filesAt };
  const [planAll] = useState(() => planner<Item>());
  const states = [olderState, newerState];
  const missing = states.some((state) => state === 'more' || state === 'loading')
    ? 'loads'
    : states.includes('failed')
      ? 'failed'
      : undefined;
  const finder = useRef<FindControl>(null);
  const marks = useMarks({
    view,
    body: near.body,
    pieces: planned.pieces,
    range,
    voice,
    loads: missing === 'loads',
    elementsOf,
    everything: () =>
      planAll({ entries: list, isOpen: () => true, wordsOf: (entry) => answers.live.of(entry.text) }).pieces,
    reveal: (id, itself) => reveal(id, itself, true),
    onEnd: endSearch,
    onFound: (hits) => finder.current?.show(hits),
    goTo: (key, part) => near.control.goTo(key, { to: 'middle', part }),
  });
  const stops = useStops({
    view,
    body: near.body,
    elementsOf,
    pieces: planned.pieces,
    boxes: planned.boxes,
    first,
    goTo: (key, arrive) => {
      const part = (element: Element): null => {
        arrive(element);
        return null;
      };
      near.control.goTo(key, { part });
    },
  });

  // A search is only complete with all entries. So it loads them, one part after the other.
  const [searches, setSearches] = useState(false);
  const find = (text: string): Found => {
    setSearches(text.trim() !== '');
    return marks.find(text);
  };
  // Older and newer entries, as soon as their line is in the page.
  const asked = useRef<{ older?: History | undefined; newer?: History | undefined }>({});
  useEffect(() => {
    const ask = (side: Side, history: History | undefined): void => {
      if (history?.state !== 'more') {
        asked.current[side] = undefined;
        return;
      }
      const at = planned.pieces.findIndex((piece) => piece.kind === 'side' && piece.side === side);
      if ((!searches && (at < first || at >= last)) || asked.current[side]) return;
      asked.current[side] = history;
      history.onLoad();
    };
    ask('older', older);
    ask('newer', newer);
  }, [older, newer, planned, first, last, searches]);

  /** With no wish, it changes. */
  const setOpenOf = (id: string, wish?: boolean): void => {
    const entry = planned.byId.get(id);
    const before = entry ? isOpenNow(entry) : visit.open.get(id) === true;
    const next = wish ?? !before;
    if (next === before) return;
    if (foundNow.current.has(id)) keepFound(new Set([...foundNow.current].filter((one) => one !== id)));
    keepOpen([[id, next]]);
    if (entry) onOpenChange?.(entry, next);
  };
  useImperativeHandle(control, () => ({
    toEnd: () => {
      reader.endWait();
      near.control.toEnd();
    },
    place: () => placeNow() ?? 'end',
    goTo: (id, { to, light = true } = {}) => {
      reveal(id);
      const piece = latest.current.planned.pieces.find((one) => 'entry' in one && one.entry.id === id);
      const arrive = (element: Element): null => {
        if (light) arriveAt(element);
        return null;
      };
      if (piece) reader.endWait();
      return piece !== undefined && near.control.goTo(piece.key, { ...(to && { to }), part: arrive });
    },
    open: (id, wish = true) => setOpenOf(id, wish),
    openFind: () => finder.current?.open(),
    find,
    findNext: marks.findNext,
  }));

  const actionsOf = (id: string): readonly ItemAction[] => {
    const entry = planned.byId.get(id);
    return entry && actions ? actions(entry) : [];
  };
  const run = (value: string, id: string, target: HTMLElement | null): void => {
    const entry = planned.byId.get(id);
    if (entry) onAction?.(value, entry, { target });
  };
  /** A link to a place in the same text, for example a title. The part with it can be far from the view. */
  const follow = (event: MouseEvent): boolean => {
    const link = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null;
    const { current: element } = near.body;
    if (!link || !element || !format.has || event.defaultPrevented) return false;
    const id = link.getAttribute('href')?.slice(1) ?? '';
    const from = planned.pieces[first + elementsOf(element).findIndex((one) => one.contains(link))];
    if (from?.kind !== 'block') return false;
    const to = planned.pieces.find(
      (one) => one.kind === 'block' && one.entry === from.entry && format.has?.(one.block, id),
    );
    if (!to) return false;
    event.preventDefault();
    return near.control.goTo(to.key, {
      to: 'start',
      part: (one) => {
        arriveAt(one.querySelector(`#${CSS.escape(id)}`) ?? one);
        return null;
      },
    });
  };
  const press = (event: MouseEvent): void => {
    if (follow(event)) return;
    const { target, clientX, clientY } = event;
    const part = target instanceof Element ? target.closest<HTMLElement>('[data-act], [data-do]') : null;
    const { act, do: wish, id = '' } = part?.dataset ?? {};
    if (wish !== undefined) {
      run(wish, id, part);
      return;
    }
    if (act === undefined) {
      // A selection ends with a click too.
      const mark = getSelection()?.isCollapsed === false ? undefined : marks.markAt(clientX, clientY);
      if (mark) run(mark.mark, mark.entry, target instanceof HTMLElement ? target : null);
      return;
    }
    if (act === opens) setOpenOf(id);
    else if (act === closes) {
      // The end of the content goes away, so the reader is at its line again.
      flushSync(() => setOpenOf(id, false));
      const line = latest.current.planned.pieces.find((one) => one.kind === 'entry' && one.entry.id === id);
      if (line)
        near.control.goTo(line.key, {
          part: (element) => {
            focusPiece(element);
            return null;
          },
        });
    } else if (act === 'older') older?.onLoad();
    else if (act === 'newer') newer?.onLoad();
  };

  const [touch] = useState<Touch>(() => ({
    actionsOf: (entry) => latest.current.actions?.(entry) ?? [],
    onAction: (value, id, target) => {
      const now = latest.current;
      const entry = now.planned.byId.get(id);
      if (entry) now.onAction?.(value, entry, { target });
    },
  }));

  const copyAll = useCopyAll(near.body, () => textOfAll(list, voice, isOpen), range);
  const { TalkRail } = rails.use(rail !== false) ?? {};
  /** The message of the person above the first piece in the page. */
  const above = TalkRail ? ownBefore(planned.pieces, first) : undefined;
  const goToOwn = (id: string): boolean =>
    latest.current.planned.byId.has(id) &&
    near.control.goTo(id, {
      to: 'start',
      part: (element) => {
        light(element);
        return null;
      },
    });
  const names = { answer: words.assistantMessage, steps: words.steps };
  const covered = isThere(over);
  const toEnd = (
    <ToEnd
      change={button}
      hidden={covered}
      onPress={() => {
        reader.endWait();
        near.control.toEnd();
        // The button goes away, and the focus must not go to the start of the page.
        view.current?.focus({ preventScroll: true });
      }}
    />
  );
  // Both sides have the room of the scroll bar, so the text is in the middle above the field.
  useLayoutEffect(() => giveBarWidth(view.current), [view]);
  return (
    <div
      className="nd-conversation nd-talk nd-chat nd"
      data-size="large"
      data-width={width === 'full' ? 'full' : undefined}
    >
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- it only looks at how the focus came */}
      <section
        ref={view}
        className="nd-conversation-view nd"
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the keyboard must be able to scroll the list
        tabIndex={0}
        aria-label={label ?? words.conversation}
        {...copyAll}
        // After a press, a key such as Page Up makes the browser show its line for the focus. So the list has its own.
        onFocus={({ target, currentTarget }) => {
          if (target === currentTarget && focusCameByKey()) currentTarget.setAttribute('data-by-key', '');
        }}
        onBlur={({ currentTarget }) => currentTarget.removeAttribute('data-by-key')}
      >
        {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- one listener for the buttons in it */}
        <div ref={near.body} className="nd-talk-list nd" onClick={press}>
          {drawPieces(
            planned,
            first,
            last,
            {
              format,
              userFormat,
              own,
              detail,
              menu: actions && menu,
              touch: actions && isTouch ? touch : undefined,
              filesAt,
            },
            names,
          )}
        </div>
      </section>
      {actions ? (
        <RowTools
          list={near.body}
          menu={menu}
          actionsOf={actionsOf}
          size={(id) => (planned.byId.get(id)?.kind === 'step' ? 'tiny' : 'small')}
          noteOf={(id) => {
            const entry: Entry | undefined = planned.byId.get(id);
            return entry && 'time' in entry && entry.time !== undefined
              ? { text: momentText(entry.time), title: fullMoment(entry.time) }
              : undefined;
          }}
          onAction={run}
        />
      ) : null}
      <FindBar
        view={view}
        className="nd-talk-find nd"
        label={words.find}
        words={words}
        alone
        control={finder}
        keys={search === 'keys' && !covered}
        find={find}
        findNext={marks.findNext}
        place={marks.place}
        missing={missing}
        onRetry={() => {
          for (const history of [older, newer]) if (history?.state === 'failed') history.onLoad();
        }}
      />
      {covered ? <Over view={view}>{over}</Over> : null}
      {TalkRail ? (
        <TalkRail
          view={view}
          list={near.body}
          entries={list}
          rail={typeof rail === 'object' ? rail : noOptions}
          format={format}
          userFormat={userFormat}
          above={above}
          change={railEnd}
          isAtEnd={() => endNow.current}
          goTo={goToOwn}
        />
      ) : null}
      {isThere(dock) ? (
        <div ref={docked} className="nd-edge nd-conversation-dock nd" data-side="bottom" data-nd-dock="">
          {toEnd}
          {dock}
        </div>
      ) : (
        toEnd
      )}
    </div>
  );
}

const light = (element: Element): void => flash(element.querySelector('.nd-talk-card') ?? element);

/** After a jump: a light shows the place, and after a key, the focus goes there too. */
function arriveAt(element: Element): void {
  light(element);
  if (focusCameByKey()) focusOn(element);
}

const coarse = '(pointer: coarse)';
const hasTouch = (): boolean => matchMedia(coarse).matches;
const noTouch = (): boolean => false;
function watchPointer(change: () => void): () => void {
  const pointer = matchMedia(coarse);
  pointer.addEventListener('change', change);
  return () => pointer.removeEventListener('change', change);
}

/** A screen reader says so many letters of an answer that is complete. All of it is in the page. */
const mostSaid = 600;

/** The space at the start of the list. A place counts from its end, so an offset of 0 has it too. */
const spaceOf = (body: HTMLElement | null): number =>
  body ? Number.parseFloat(getComputedStyle(body).paddingBlockStart) || 0 : 0;

const isThere = (part: ReactNode): boolean => part !== undefined && part !== null && part !== false;

const mapOf = <Item extends Entry>(entries: readonly Item[]): ReadonlyMap<string, Item> =>
  new Map(entries.map((entry) => [entry.id, entry]));

/** The button to the end. It changes without a new list. */
function ToEnd({
  change,
  hidden,
  onPress,
}: {
  change: Ref<(atEnd: boolean) => void>;
  hidden: boolean;
  onPress: () => void;
}): ReactElement | null {
  const words = useChatWords();
  const [atEnd, setAtEnd] = useState(true);
  useImperativeHandle(change, () => setAtEnd);
  return atEnd || hidden ? null : (
    <button
      type="button"
      className="nd-conversation-jump nd"
      aria-label={words.toNewest}
      title={words.toNewest}
      onClick={onPress}
    >
      <ArrowDownIcon />
    </button>
  );
}
