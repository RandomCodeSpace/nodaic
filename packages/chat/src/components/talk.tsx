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
import { useChatWords, type ChatWords } from './words.tsx';
import type { Entry, InnerEntry, LineEntry, OwnEntry, TurnEntry } from './talk-entries.ts';
import {
  alertText,
  Answer,
  closes,
  drawPiece,
  fullMoment,
  isForBrowser,
  momentText,
  opens,
  Steps,
  type Drawing,
  type Touch,
} from './talk-views.tsx';
import { textOfAll, useCopyAll } from './talk-copy.ts';
import { useHistory, type History, type OlderHistory } from './talk-history.ts';
import { nearOf, placeOf, Reader, type ConversationPlace } from './talk-place.ts';
import { isLong, startOf, turnSaid, type Voice } from './talk-said.ts';
import { focusOn, focusPiece, useStops } from './talk-stops.ts';
import { liveWords, wordsOf } from './talk-words.ts';
import { guessLines, plainText } from './plain-text.tsx';
import {
  around,
  isCard,
  standsAlone,
  newerKey,
  olderKey,
  planner,
  type Piece,
  type Plan,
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
   * A press: the `value` of an action or a fix, or the `id` of a part of a turn or of a file. An action with `copies` or `href`
   * is complete without your application, so it is not here. The third value has the element of the press, for example to open a
   * popover there.
   */
  onAction?: ((action: string, entry: Item | InnerEntry, place: ActionPlace) => void) | undefined;
  /**
   * What a person can do with an entry, for example copy it. It is asked for the entries near the view, so make it cheap: give
   * `copies` as a function. Without actions, an entry has no menu. The buttons of the last answer are the ones of its `turn`.
   */
  actions?: ((entry: Item | InnerEntry) => readonly ItemAction[]) | undefined;
  onOpenChange?: ((entry: Item | InnerEntry, open: boolean) => void) | undefined;
  /** The end with the old messages, if it is not complete. */
  older?: OlderHistory | undefined;
  /**
   * The end with the new messages, if it is not complete. Until then, the reader is not at the end: the list does not follow
   * it, and the button to the newest message shows.
   */
  newer?: History | undefined;
  /**
   * The button to the newest message, or the End key, while `newer` says that there is more: load the last page. The list goes
   * to its end as soon as `newer` is gone. Without it, they go to the end of what is loaded.
   */
  onLatest?: (() => void) | undefined;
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
  /**
   * A message of the person, or of a different sender, shows exactly so many lines until the reader opens it. Without it, only a
   * very long one is cut. `open` of the `control` opens one, and a search opens the one with the place that it found.
   */
  messageLines?: number | undefined;
  /** Where the files of a message stand: before its words, or after them if the words say what the files are for. */
  filesAt?: 'start' | 'end' | undefined;
  /** What a screen reader hears without a press: each finished answer that comes while the person is there and each turn that fails, or only what has `alert`. */
  says?: 'answers' | 'alerts' | undefined;
  /** Before the first entry. */
  start?: ReactNode;
  /** After the last entry. */
  end?: ReactNode;
  /** What stands below the list, for example a `Composer`. */
  dock?: ReactNode;
  /**
   * A different view over the entries, or "Loading" while the person waits for an entry that is not loaded yet. It does not scroll
   * with the list. The `dock` stays in use, the list keeps its place, and `goTo` of the `control` works below it.
   */
  over?: ReactNode;
  /** `full` uses the complete width of the place. Without it, the lines have the best length to read. */
  width?: 'full' | undefined;
  /**
   * The search of a browser finds only what is near the view. With `keys`, Ctrl+F and Cmd+F open the one of the list, and a
   * second press opens the one of the browser. Without it, only `openFind` of `control` opens it.
   */
  search?: 'keys' | undefined;
  /** The name of the list for a screen reader. */
  label?: string | undefined;
  control?: Ref<ConversationControl> | undefined;
  /** The reader came to the newest message, or left it. */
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
  messageLines: number | undefined;
}

/** A line of a message. The button for the other lines is as high. */
const messageLine = 25;

function guessOf<Item extends Entry>(
  piece: Piece<Item>,
  width: number,
  { format, userFormat, full, touch, messageLines }: Look,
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
  if (isCard(entry)) {
    const isOpen = piece.kind === 'entry' && piece.open;
    const isCut = isLong(entry.text) && !isOpen;
    const most = messageLines === undefined || isOpen ? Infinity : messageLines * messageLine;
    // A short message has one line more or less in its guess. With a cut, the height is known.
    const beside = entry.files?.length ? 74 : messageLines === undefined ? 34 : 21;
    let height = 0;
    for (const block of wordsOf(userFormat, isCut ? startOf(entry.text) : entry.text).cut.blocks)
      height += userFormat.guess(block, room * cardPart);
    return beside + (height - 12 > most ? most + messageLine + 12 : height);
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
      for (const part of message.children) {
        const box = part.hasAttribute('data-talk-answer') ? (part.firstElementChild ?? part) : part;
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
  words: ChatWords,
): ReactElement[] {
  const all: ReactElement[] = [];
  let at = first;
  while (at < end) {
    const message = messages[at] ?? '';
    const inMessage: ReactElement[] = [];
    let name: string | undefined;
    /** Something in it is of the assistant, and not only news or a part of the application. */
    let isSaid = false;
    while (at < end && messages[at] === message) {
      const box = boxes[at] ?? '';
      const holder = holders[at] ?? 'none';
      const inBox: ReactElement[] = [];
      let hasSteps = false;
      while (at < end && boxes[at] === box) {
        const piece = pieces[at];
        const element = piece && drawPiece(piece, drawing);
        if (element) inBox.push(element);
        isSaid ||= !(piece && 'entry' in piece && isNews(piece.entry));
        hasSteps ||= piece !== undefined && !('entry' in piece && piece.entry.kind === 'asked');
        at += 1;
      }
      if (holder === 'none') inMessage.push(...inBox);
      else if (holder === 'words') {
        const last = pieces[at - 1];
        const entry = last?.kind === 'block' ? last.entry : undefined;
        name ??= entry?.label;
        const text = (
          <div
            key={box}
            className="nd-talk-words nd-prose nd-flow nd"
            data-compact=""
            data-size="large"
            data-talk-box=""
          >
            {inBox}
          </div>
        );
        inMessage.push(
          entry ? (
            <Answer
              key={box}
              entry={entry}
              menu={drawing.menu}
              usable={!endsTurn(pieces, messages, message, at) && drawing.hasActions(entry)}
              touch={drawing.touch !== undefined}
            >
              {text}
            </Answer>
          ) : (
            text
          ),
        );
      } else
        inMessage.push(
          <Steps key={box} scale={scales.get(box)} label={hasSteps ? words.steps : undefined}>
            {inBox}
          </Steps>,
        );
    }
    const [only] = inMessage;
    const piece = pieces[at - 1];
    const alone =
      piece?.kind === 'side' ||
      piece?.kind === 'slot' ||
      (piece?.kind === 'entry' && inMessage.length === 1 && standsAlone(piece.entry));
    if (alone && only) all.push(<Fragment key={message}>{only}</Fragment>);
    else {
      // The toolbar of an answer stands in the line of its turn, and comes when the pointer is on the answer.
      const turn = lineOf(pieces, messages, message, at);
      all.push(
        <article
          key={message}
          className="nd-talk-message nd"
          aria-label={name ?? (isSaid ? words.assistantMessage : undefined)}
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

const isNews = ({ kind }: Entry): boolean => kind === 'line' || kind === 'asked' || kind === 'own';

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

/** After this place, the turn of the message ends without more words. Then the line of the turn has the buttons for them. */
function endsTurn(
  pieces: readonly Piece[],
  messages: readonly string[],
  message: string,
  from: number,
): boolean {
  for (let at = from; messages[at] === message; at += 1) {
    const piece = pieces[at];
    if (piece?.kind === 'block') return false;
    if (piece?.kind === 'entry' && piece.entry.kind === 'turn') return true;
  }
  return false;
}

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
  onLatest,
  memory,
  place,
  rail = false,
  messageLines,
  filesAt = 'start',
  says = 'answers',
  start,
  end,
  dock,
  over,
  width,
  search,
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
  const hasNewer = newer !== undefined;
  const olderWords = lineWordsOf(older);
  const newerWords = lineWordsOf(newer);
  const planned = useMemo(
    () =>
      plan({
        entries: list,
        isOpen,
        wordsOf: (entry) => answers.live.of(entry.text),
        older: olderState && { state: olderState, words: olderWords },
        newer: newerState && { state: newerState, words: newerWords },
        start,
        end,
      }),
    [plan, list, isOpen, answers, olderState, olderWords, newerState, newerWords, start, end],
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
      guessOf(piece, room, { format, userFormat, full: width === 'full', touch: isTouch, messageLines }),
    follow: true,
    isOpenEnd: hasNewer,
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
  /** The alerts that were there, the turns that ran, and all other entries. */
  const told = useRef<{
    alerts: ReadonlySet<string>;
    running: ReadonlySet<string>;
    others: ReadonlySet<string>;
    hasNewer: boolean;
  }>(undefined);
  useEffect(() => {
    const alerts: LineEntry[] = [];
    const turns: TurnEntry[] = [];
    for (const entry of list as readonly Entry[])
      if (entry.kind === 'line' && entry.alert === true) alerts.push(entry);
      else if (entry.kind === 'turn') turns.push(entry);
    const { current: old } = told;
    const running = new Set(turns.filter(({ state }) => state === 'running').map(({ id }) => id));
    told.current = {
      alerts: new Set(alerts.map(({ id }) => id)),
      running,
      others: new Set(list.filter(({ id }) => !running.has(id)).map(({ id }) => id)),
      hasNewer,
    };
    // What was there from the start is no news.
    if (!old || !view.current) return;
    const news = alerts.findLast(({ id }) => !old.alerts.has(id));
    const failed =
      says === 'answers' && turns.findLast(({ id, state }) => state === 'failed' && old.running.has(id));
    // The application can say the same failure in a line. Then this line has the better words.
    const fault = news ? alertText(news, format) : failed ? turnSaid(words, failed) : undefined;
    const said = says === 'answers' && !old.hasNewer ? newAnswers(list, old.others) : [];
    if (fault !== undefined) said.push(fault);
    if (said.length > 0) announce(view.current, said.join(' '));
  }, [list, view, format, says, words, hasNewer]);
  const lost = [
    olderState === 'failed' && (olderWords ?? words.notLoaded),
    newerState === 'failed' && (newerWords ?? words.notLoaded),
  ].find(Boolean);
  useEffect(() => {
    if (lost && view.current) announce(view.current, lost);
  }, [lost, view]);
  useEffect(() => () => live.stop(), [live]);

  const opener = useRef<(id: string, wish: boolean) => void>(undefined);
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
    if (to || isComplete) reader.leave();
    // The jump draws, and React permits that only after this step. It is still before the picture.
    if (to) queueMicrotask(() => near.control.goTo(to.key, { ...to, to: spaceOf(near.body.current) }));
  }, [reader, planned, list, isComplete, near.control, near.body]);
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
    messageLines,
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
    // The place in view is the one of the search now.
    if (text.trim() !== '') reader.leave();
    return marks.find(text);
  };
  const history = useHistory({
    view,
    reader,
    control: near.control,
    older,
    newer,
    onLatest,
    pieces: planned.pieces,
    first,
    end: last,
    searches,
  });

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
      reader.leave();
      reader.rest();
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
      if (piece) reader.leave();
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
      if (isForBrowser(event, part, onAction !== undefined)) return;
      if (part instanceof HTMLAnchorElement) event.preventDefault();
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
    } else if (act === 'older') older?.onLoad('press');
    else if (act === 'newer') newer?.onLoad('press');
  };

  useLayoutEffect(() => {
    opener.current = setOpenOf;
  });
  const [openFrom] = useState(() => (id: string, wish: boolean) => opener.current?.(id, wish));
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
  const goToOwn = (id: string): boolean => {
    if (!latest.current.planned.byId.has(id)) return false;
    reader.leave();
    return near.control.goTo(id, {
      to: 'start',
      part: (element) => {
        light(element);
        return null;
      },
    });
  };
  const covered = isThere(over);
  const toEnd = (
    <ToEnd
      change={button}
      hidden={covered}
      onPress={() => {
        history.toLatest();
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
              hasActions: ({ id }) => actionsOf(id).length > 0,
              touch: actions && isTouch ? touch : undefined,
              filesAt,
              messageLines,
              onOpen: openFrom,
            },
            words,
          )}
        </div>
      </section>
      {actions ? (
        <RowTools
          list={near.body}
          menu={menu}
          actionsOf={actionsOf}
          size={(id) => (isLarge(planned.byId.get(id)) ? 'small' : 'tiny')}
          noteOf={(id) => {
            const entry: Entry | undefined = planned.byId.get(id);
            // The time of an `incoming` message is in its text.
            return entry && entry.kind !== 'incoming' && 'time' in entry && entry.time !== undefined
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
          for (const side of [older, newer]) if (side?.state === 'failed') side.onLoad('press');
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

/** The words of the line at an end: why it did not load, or the name of its button. */
const lineWordsOf = (side: History | undefined): string | undefined =>
  side?.state === 'failed' ? side.error : side?.state === 'more' ? side.words : undefined;

/** Beside a message and in the line of a turn, there is room for larger buttons. */
const isLarge = (entry: Entry | undefined): boolean =>
  entry !== undefined && (isCard(entry) || entry.kind === 'turn');

/**
 * The answers that came complete after the last entry that was there, as a screen reader says them. An entry before that one is
 * from a page of the history. The line of a turn that ran does not count, because an answer comes before it.
 */
function newAnswers(list: readonly Entry[], known: ReadonlySet<string>): string[] {
  const last = list.findLastIndex(({ id }) => known.has(id));
  return last < 0
    ? []
    : list
        .slice(last + 1)
        .flatMap((entry) =>
          entry.kind === 'answer' && typeof entry.text === 'string' && entry.text !== ''
            ? [entry.text.slice(0, mostSaid)]
            : [],
        );
}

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
