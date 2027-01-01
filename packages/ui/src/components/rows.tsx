'use client';

import {
  Fragment,
  memo,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ForwardedRef,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import { ListTip } from './list-tip.tsx';
import { ago, day, hour, minutesTo, nextChange } from './ago.ts';
import { useClock, type ClockText } from './clock.ts';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { ChevronDownIcon, ChevronRightIcon } from './icons.tsx';
import { flash } from './flash.ts';
import { SegmentMeter } from './meters.tsx';
import { timeOf, type Moment } from './moment.ts';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import {
  isClosingKey,
  OpenCard,
  useOpened,
  useShowOpened,
  type NeverOpens,
  type OpensInPlace,
} from './open-card.tsx';
import { nearMemory, type NearMemory, type NearPlace } from './near-view.ts';
import { watchClicks } from './press-guard.ts';
import { RowInput, type RowRename } from './row-input.tsx';
import { RowTools, rowAttribute, type ItemAction } from './row-tools.tsx';
import type { Left, LeftList } from './rows-gone.ts';
import { Gone, goneRows, hasRow, type RowLeave } from './rows-left.tsx';
import { useMarks } from './rows-marks.ts';
import {
  headKey,
  rowByLetters,
  rowPlanner,
  shownRow,
  type RowFolds,
  type RowGround,
  type RowItem,
  type RowPiece,
  type RowSection,
  type RowState,
  type RowStop,
} from './rows-plan.ts';
import { visitsOf } from './visits.ts';
import { useWideWidth, WideSlot, WideWords, type RowButtons } from './rows-wide.tsx';
import { safeHref } from './safe-href.ts';
import { sameValue } from './same-value.ts';
import { useMenu, type MenuLink } from './shared-menu.tsx';
import { holdRows, watchUse } from './steady-order.ts';
import { Tile } from './tile.tsx';
import { cutParts, tipAttribute, type TipPart } from './tooltip-control.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useNearView } from './use-near-view.ts';
import { useRowFocus } from './use-row-focus.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { useStarted } from './use-started.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface RowsControl {
  /** Brings a row into view. `false`: it is not in the list, or closed. */
  goTo: (id: string) => boolean;
  /** Puts the field for a new name into a row, for example from its menu. `false`: this row gets none now. */
  rename: (id: string) => boolean;
  /**
   * Call it when an action takes a row away. The row keeps its place and its height, with its name, your words and "Undo",
   * so no other row comes under the pointer. It goes after 8 seconds, but not while the pointer is in the list. Give the list
   * its new rows as always. `false`: the row is not in the list.
   */
  leave: (id: string, how: RowLeave) => boolean;
}

/** A new name for a row, in its place. F2 or a double click starts it. */
export interface RowsRename {
  /** The name of the field, for a screen reader, for example "Name of the file". */
  label: string;
  /** The new name. It is `''` if the person took the name away. It is not called if nothing changed. */
  onRename: (name: string, id: string) => void;
  /** Without it, each row can get a new name. */
  can?: ((id: string) => boolean) | undefined;
  /** A button in the field that finds a name. */
  suggest?: ((id: string) => RowRename['suggest']) | undefined;
}

interface RowsBase<Label extends string> extends Omit<
  NativeProps<'div'>,
  'children' | 'title' | 'aria-label' | 'role'
> {
  /** The name of the list for a screen reader. */
  label: Name<Label>;
  /** The row of what is open now. If it is in a closed row, that one shows it. */
  current?: string | undefined;
  /**
   * The current row comes into view by itself, at the start and each time it changes, before a person sees the list. A row that
   * is in view stays where it is.
   */
  followCurrent?: boolean | undefined;
  /**
   * What a person can do with a row. It is asked only when somebody wants to do something. The ones with `inRow` are in the
   * row while the pointer or the focus is on it. All are in the menu: right click, long press, or the key for the menu.
   */
  actions?: ((id: string) => readonly ItemAction[]) | undefined;
  /** The `value` of an action, or of a button beside the row. */
  onAction?: ((action: string, id: string) => void) | undefined;
  /**
   * More facts of a row, in a tooltip. It is asked only when the tooltip opens. Without facts, the tooltip shows a text that
   * is cut.
   */
  tipOf?: ((id: string) => ReactNode) | undefined;
  /**
   * The person wants to open or close a row or a section. With it, the list shows what their `open` says, and
   * it keeps nothing itself.
   */
  onFold?: ((id: string, open: boolean, what: 'row' | 'section') => void) | undefined;
  rename?: RowsRename | undefined;
  /** A row that has rows below it is a card together with them. */
  cards?: boolean | undefined;
  /** The list is as high as its rows, up to the `max-height` that your class gives it. */
  fits?: boolean | undefined;
  /** A name for this list. It then keeps its place, and what is open, for the next visit. */
  memory?: string | undefined;
  /**
   * Words to underline, for example the ones of a search. Capitals do not count. Each one is marked in the titles, in the
   * second lines and in the `wide` words.
   */
  marks?: readonly string[] | undefined;
  /** What stands in a list without rows. */
  empty?: ReactNode;
  control?: Ref<RowsControl> | undefined;
}

/** The buttons stand beside the rows only in a list with `wide`. */
type RowsWidth =
  | {
      /**
       * Each row goes on to the right over the page, with its `wide` words, its buttons or its `meter`, and a few words at the end.
       * The number is the width of the list without them, in pixels, for example of your sidebar: this part of a row stays where
       * it is when `wide` comes or goes. In a place with less than 912 px, the words and the buttons of a row stand below it.
       */
      wide?: number | undefined;
      buttonsOf?: undefined;
    }
  | {
      wide: number | undefined;
      /** The buttons beside a row in a list with `wide`. It is asked only for the rows near the view. */
      buttonsOf?: ((id: string) => RowButtons) | undefined;
    };

/** What a press on a row does. A row with an `href` is a link, and one with `rows` below it can open these. */
type RowsPress =
  | (NeverOpens & {
      /** A press on a row. A press for a new tab goes to the browser. */
      onOpen?: ((id: string) => void) | undefined;
    })
  /** The row opens in its place. */
  | (OpensInPlace & { onOpen?: undefined })
  /**
   * A press on a row still goes to `onOpen`. Only your application opens the content below the row, for example a question
   * after a press on one of its buttons.
   */
  | (OpensInPlace & {
      onOpen: (id: string) => void;
      opened: string | null | readonly string[] | undefined;
    });

export type RowsProps<Label extends string = string> = RowsBase<Label> &
  RowsWidth &
  RowsPress &
  (
    | { rows: readonly RowItem[]; sections?: undefined }
    | {
        rows?: undefined;
        /** Rows with titles. */
        sections: readonly RowSection[];
      }
  );

/** What a list keeps for the next visit. */
class Visit {
  readonly near: NearMemory = nearMemory();
  #place: NearPlace | undefined;
  #folds: RowFolds = new Set();
  #opened: ReadonlySet<string> | undefined;
  get place(): NearPlace | undefined {
    return this.#place;
  }
  get folds(): RowFolds {
    return this.#folds;
  }
  get opened(): ReadonlySet<string> | undefined {
    return this.#opened;
  }
  keepOpened(ids: ReadonlySet<string>): void {
    this.#opened = ids;
  }
  keepPlace(place: NearPlace | undefined): void {
    this.#place = place;
  }
  keepFolds(folds: RowFolds): void {
    this.#folds = folds;
  }
}

const visitOf = visitsOf(() => new Visit());

const hasLines = ({ detail, state, wide }: RowItem): boolean =>
  detail !== undefined || state !== undefined || wide !== undefined;

/** A press on the row opens its own content, and not a page or the rows below it. */
const opensInPlace = ({ rows, href }: RowItem): boolean => rows === undefined && href === undefined;

/** What nobody measured yet: the content of an open row. */
const usualContent = 160;

/**
 * The heights of the CSS, in pixels for a letter of 16. A row below the head of a card is a `child`, and one in a section with
 * the look of a card is a `member`.
 */
function heightOf(
  piece: RowPiece,
  finger: boolean,
  opened: ReadonlySet<string>,
  as?: 'child' | 'member',
): number {
  const child = as === 'child';
  if (piece.kind === 'head' && as === 'member') return finger ? 44 : 42;
  if (piece.kind === 'head') return (finger && piece.section.folds ? 44 : 28) + (piece.tight ? 0 : 8);
  if (piece.kind === 'row') {
    const own = hasLines(piece.row) && !child ? 52 : as === 'member' ? 36 : 32;
    const content = opened.has(piece.key) ? usualContent : 0;
    // A row in a card has the line above it too.
    return content + (finger ? Math.max(own, child ? 45 : 44) : own);
  }
  const isCard = piece.kind === 'card';
  const isGroup = piece.kind === 'group';
  const inside = piece.pieces.reduce(
    (sum, one, at) =>
      sum + heightOf(one, finger, opened, isGroup ? 'member' : isCard && at > 0 ? 'child' : undefined),
    0,
  );
  if (isGroup) return inside + 8;
  return inside + (isCard ? (piece.tight ? 8 : 14) : 18);
}

/** The server does not know if there is a finger, and the first picture in the browser must be the same as its HTML. */
const isFinger = (hasStarted: boolean): boolean => hasStarted && matchMedia('(pointer: coarse)').matches;
const keyOf = (piece: RowPiece): string => piece.key;

/** What is the same for all rows of a list. */
interface Shared {
  /** What a press on a row does. Without it, it opens and closes the rows below it. */
  opens: 'open' | 'card' | undefined;
  wide: boolean;
  menu: MenuLink | undefined;
  /** The names of the two tooltips. */
  tip: string;
  signTip: string;
}

/** What is different for one of the rows. */
interface Now {
  shared: Shared;
  current: string | undefined;
  /** The current one is in this closed row. */
  holds: boolean;
  stop: string | undefined;
  renaming: { id: string; field: RowRename } | undefined;
  /** The rows that are open in their place, and what is in them. */
  opened: ReadonlySet<string>;
  contentOf: ((id: string) => ReactNode) | undefined;
  onClose: (id: string) => void;
  openerOf: (id: string) => HTMLElement | null;
  buttonsOf: ((id: string) => RowButtons) | undefined;
  gone: ReturnType<typeof goneRows.now>;
}

/** The letters of a person who looks for a row belong together for so long, in milliseconds. */
const typing = 800;

/**
 * A list from data: threads, files, checks, results. It draws only what is near the view, so it can have thousands of rows.
 * It needs a place with a height, and it scrolls itself.
 */
export const Rows = withRef(function Rows<Label extends string>(
  {
    label,
    rows,
    sections,
    current,
    followCurrent = false,
    onOpen,
    contentOf,
    multiple,
    opened,
    defaultOpened,
    onOpenedChange,
    actions,
    onAction,
    wide,
    buttonsOf,
    tipOf,
    onFold,
    rename,
    cards = false,
    fits = false,
    memory,
    marks,
    empty,
    control,
    className,
    ...rest
  }: RowsProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const hasStarted = useStarted();
  useScrollMark();
  useEffect(() => watchClicks(), []);
  const [visit] = useState(() => visitOf(memory));
  const [ownFolds, setFolds] = useState(visit.folds);
  const folds = onFold ? noFolds : ownFolds;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- they are together in the properties
  const inPlace = { contentOf, multiple, opened, defaultOpened, onOpenedChange } as OpensInPlace | NeverOpens;
  const { ids: openIds, toggle: toggleCard } = useOpened(inPlace, visit);
  const opensByPress = contentOf !== undefined && onOpen === undefined;
  const [planner] = useState(rowPlanner);
  const menu = useMenu();
  const tip = useId();
  const words = useWords();

  // While a person uses the list, the rows that they know keep their order.
  const [inUse, setInUse] = useState(false);
  const [lefts, setLefts] = useState(noneLeft);
  const given = sections ?? rows;
  const [kept, setKept] = useState(() => ({ given, inUse, sections: sectionsOf(sections, rows) }));
  let known = kept.sections;
  if (kept.given !== given || kept.inUse !== inUse) {
    const next = sectionsOf(sections, rows);
    known = keepSections(kept.sections, inUse ? holdSections(kept.sections, next) : next);
    setKept({ given, inUse, sections: known });
  }
  const gone = goneRows.use(Boolean(control));
  const list = useMemo(() => gone?.withLeft(known, lefts) ?? known, [gone, known, lefts]);
  const { pieces, stops } = useMemo(() => planner(list, folds, cards), [planner, list, folds, cards]);

  const near = useNearView<RowPiece, HTMLDivElement, HTMLUListElement>({
    items: pieces,
    keyOf,
    guess: (piece) => heightOf(piece, isFinger(hasStarted), openIds),
    start: visit.place,
    memory: visit.near,
    onRest: () => {
      // At its start, the next visit has the new rows in view.
      visit.keepPlace(near.control.isAtStart() ? undefined : near.control.place());
    },
    onStop: (place, isAtStart) => visit.keepPlace(isAtStart ? undefined : place),
    staysAtStart: !inUse,
    // For example, a second list below this one opens and takes a part of its height.
    stays: () => (shown === undefined ? null : (controlOf(shown)?.closest('.nd-items-row') ?? null)),
  });
  const { first, end } = near.range;
  const joined = useJoinedRef(near.view, useJoinedRef(useWideWidth(near.view, near.body, wide), ref));
  useEffect(() => (near.view.current ? watchUse(near.view.current, setInUse) : undefined), [near.view]);
  const { backToStart } = near.control;
  useLayoutEffect(() => {
    if (!inUse) backToStart();
  }, [inUse, backToStart]);

  const inPage = useMemo(() => pieces.slice(first, end), [pieces, first, end]);
  const all = useMemo(() => new Set(stops.map(({ stop }) => stop.key)), [stops]);
  const shown = useMemo(
    () => (current === undefined ? undefined : shownRow(list, all, current)),
    [list, all, current],
  );
  // One row is the stop of the Tab key: the last one with the focus, or the current one, or the first one in the page.
  const [focused, setFocused] = useState<string>();
  const stop = useMemo(() => {
    const drawn = new Set(inPage.map(keyOf));
    const own = stops.filter(
      ({ stop: one, piece }) => drawn.has(piece) && (one.kind === 'row' || canFold(one)),
    );
    const has = (id: string | undefined): boolean =>
      id !== undefined && own.some(({ stop: { key } }) => key === id);
    return has(focused) ? focused : has(shown) ? shown : own[0]?.stop.key;
  }, [inPage, stops, focused, shown]);

  const toggle = (key: string): void => {
    if (onFold) {
      const one = stops.find(({ stop: { key: own } }) => own === key)?.stop;
      if (one?.kind === 'head') onFold(one.section.id, !one.open, 'section');
      else if (one) onFold(one.key, !one.open, 'row');
      return;
    }
    const now = new Set(folds);
    if (!now.delete(key)) now.add(key);
    visit.keepFolds(now);
    setFolds(now);
  };

  /** The content of an open row can have a list of its own. */
  const isOwn = (element: Element): boolean => {
    const card = element.parentElement?.closest('.nd-open-card');
    return !card || !near.body.current?.contains(card);
  };
  /** The row of an element, also of a button of the toolbar in it. */
  const rowOf = (element: Element): string | undefined => {
    let row = element.closest('.nd-items-row');
    while (row && !isOwn(row)) row = row.parentElement?.closest('.nd-items-row') ?? null;
    return row?.querySelector<HTMLElement>(':scope > [data-key]')?.dataset['key'];
  };
  /** The control of a row or a title in the page. */
  const controlOf = (key: string): HTMLElement | null =>
    [...(near.body.current?.querySelectorAll<HTMLElement>(`[data-key="${CSS.escape(key)}"]`) ?? [])].find(
      isOwn,
    ) ?? null;
  const goTo = (key: string): boolean => {
    const piece = stops.find(({ stop: one }) => one.key === key)?.piece;
    if (piece === undefined) return false;
    return near.control.goTo(piece, { part: () => controlOf(key) });
  };
  const focus = (key: string | undefined): void => {
    if (key === undefined) return;
    if (!controlOf(key)) goTo(key);
    const own = controlOf(key);
    own?.focus({ preventScroll: true });
    own?.scrollIntoView({ block: 'nearest' });
  };

  useShowOpened(openIds, controlOf, goTo);
  const followed = useRef<string>(undefined);
  // Without dependencies, because the row can come into the list later. After this, a person can go away from it.
  useLayoutEffect(() => {
    if (!followCurrent || followed.current === current) return;
    if (current === undefined || (shown !== undefined && goTo(shown))) followed.current = current;
  });
  /** The last button beside a row that a person pressed. */
  const pressed = useRef<{ id: string; value: string }>(undefined);
  const openerOf = (id: string): HTMLElement | null => {
    const press = controlOf(id);
    const { value } = pressed.current?.id === id ? pressed.current : {};
    const buttons = press?.parentElement?.querySelectorAll<HTMLElement>(':scope > * > [data-button]');
    return [...(buttons ?? [])].find((button) => button.dataset['button'] === value) ?? press;
  };
  // A question after a press on a button gets the focus, so that a screen reader comes to it and Escape is for it.
  const wereOpen = useRef(openIds);
  useLayoutEffect(() => {
    const id = pressed.current?.id;
    const isNew = id !== undefined && openIds.has(id) && !wereOpen.current.has(id);
    wereOpen.current = openIds;
    if (!isNew || opensByPress) return;
    const row = controlOf(id)?.parentElement;
    if (row?.contains(document.activeElement))
      row.querySelector<HTMLElement>(':scope > .nd-open-card')?.focus({ preventScroll: true });
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- the functions of the drawing that has the new row
  }, [openIds]);

  const nextLeft = useRef<string>(undefined);
  const left: LeftList = {
    view: near.view,
    next: nextLeft,
    lefts,
    setLefts,
    given: known,
    shown: list,
    hasLines,
    rowOf,
    controlOf,
    goTo,
    light: flash,
  };
  const leave = (id: string, how: RowLeave): boolean => {
    if (!list.some(({ rows: own }) => hasRow(own, id))) return false;
    if (gone) gone.startLeave(left, id, how);
    // A very fast person. The row goes away for a moment, and then its place is there.
    else void goneRows.load().then((module) => module?.startLeave(left, id, how));
    return true;
  };
  const rowKeys = useMemo(
    () => stops.flatMap(({ stop: one }) => (one.kind === 'row' ? [one.key] : [])),
    [stops],
  );
  useRowFocus(near.body, rowKeys, rowOf, (key) => {
    // A row that comes back gets it a moment later.
    if (rowKeys.includes(nextLeft.current ?? '')) return;
    if (key === undefined) near.view.current?.focus({ preventScroll: true });
    else focus(key);
  });

  const [renames, setRenames] = useState<string>();
  const startRename = (id: string): boolean => {
    const isThere = stops.some(
      ({ stop: one }) => one.kind === 'row' && one.key === id && !(gone && one.row instanceof gone.LeftRow),
    );
    if (!rename || !isThere || rename.can?.(id) === false) return false;
    goTo(id);
    setRenames(id);
    return true;
  };
  // The field gives the focus back to the row.
  const wasRenaming = useRef<string>(undefined);
  useLayoutEffect(() => {
    const id = wasRenaming.current;
    wasRenaming.current = renames;
    if (
      id !== undefined &&
      renames === undefined &&
      !document.activeElement?.closest('button, a, input, textarea')
    )
      controlOf(id)?.focus({ preventScroll: true });
  });
  const renamed = stops.find(({ stop: one }) => one.kind === 'row' && one.key === renames)?.stop;
  const renaming =
    rename && renamed?.kind === 'row'
      ? {
          id: renamed.key,
          field: {
            label: rename.label,
            value: renamed.row.title,
            open: true,
            onOpen: () => undefined,
            onDone: (name: string | null) => {
              setRenames(undefined);
              if (name !== null) rename.onRename(name, renamed.key);
            },
            suggest: rename.suggest?.(renamed.key),
          },
        }
      : undefined;
  useImperativeHandle(control, () => ({ goTo, rename: startRename, leave }));

  const letters = useRef({ text: '', at: -Infinity });
  /** The row that starts with the letters, or `undefined` if the key is no letter. */
  const findRow = ({ key, timeStamp }: KeyboardEvent, at: number): number | undefined => {
    const before = timeStamp - letters.current.at < typing ? letters.current.text : '';
    if (Array.from(key).length !== 1 || (key === ' ' && before === '')) return undefined;
    const text = before + key;
    letters.current = { text, at: timeStamp };
    return rowByLetters(stops, at, text);
  };
  const keyDown = (event: KeyboardEvent): void => {
    const { key, target } = event;
    const isButton = target instanceof HTMLElement && target.dataset['act'] === 'button';
    const own = isButton ? rowOf(target) : target instanceof HTMLElement ? target.dataset['key'] : undefined;
    const at = own === undefined ? -1 : stops.findIndex(({ stop: one }) => one.key === own);
    const one = stops[at]?.stop;
    if (event.defaultPrevented || !(target instanceof Element) || !isOwn(target)) return;
    if (!one || event.ctrlKey || event.metaKey || event.altKey) return;
    if (isButton && key !== 'ArrowUp' && key !== 'ArrowDown' && key !== 'Escape') return;
    const go = (from: number, step: 1 | -1): void => {
      let next = from;
      // A title that does not fold has no control.
      while (stops[next]?.stop.kind === 'head' && !canFold(stops[next]?.stop)) next += step;
      focus(stops[next]?.stop.key);
    };
    const isEnd = key === 'ArrowLeft' || key === 'ArrowRight';
    const opens =
      isEnd && (key === 'ArrowRight') !== (getComputedStyle(event.currentTarget).direction === 'rtl');
    const hasCard = opensByPress && one.kind === 'row' && opensInPlace(one.row);
    const isOpen = openIds.has(one.key) && (hasCard || !opensByPress);
    if (isOpen ? (hasCard && isEnd && !opens) || isClosingKey(event) : hasCard && opens) toggleCard(one.key);
    else if (key === 'ArrowDown') go(at + 1, 1);
    else if (key === 'ArrowUp') go(at - 1, -1);
    else if (key === 'Home') go(0, 1);
    else if (key === 'End') go(stops.length - 1, -1);
    else if (key === 'F2' && one.kind === 'row') {
      if (!startRename(one.key)) return;
    } else if (isEnd && one.open === !opens && (one.kind === 'row' || canFold(one))) toggle(one.key);
    else if (isEnd && !opens && one.kind === 'row' && one.level > 0) {
      const { level } = one;
      focus(stops.slice(0, at).findLast(({ stop: up }) => up.kind === 'row' && up.level < level)?.stop.key);
    } else {
      const found = findRow(event, at);
      if (found === undefined) return;
      focus(stops[found]?.stop.key);
    }
    event.preventDefault();
  };
  const press = (event: MouseEvent): void => {
    const part = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-act]') : null;
    if (!part || !isOwn(part)) return;
    const id = part.dataset['key'] ?? part.dataset['fold'] ?? '';
    if (part.dataset['act'] === 'fold') {
      toggle(id);
      return;
    }
    if (part.dataset['act'] === 'undo') {
      gone?.startUndo(left, id);
      return;
    }
    if (part.dataset['act'] === 'card') {
      toggleCard(id);
      return;
    }
    if (part.dataset['act'] === 'button') {
      const own = part.getAttribute('aria-disabled') === 'true' ? undefined : rowOf(part);
      if (own === undefined) return;
      const value = part.dataset['button'] ?? '';
      pressed.current = { id: own, value };
      onAction?.(value, own);
      return;
    }
    if (part instanceof HTMLAnchorElement && (event.ctrlKey || event.metaKey || event.shiftKey)) return;
    if (!onOpen) return;
    event.preventDefault();
    onOpen(id);
  };

  const isWide = wide !== undefined;
  const isMarked = marks?.some((word) => word.trim() !== '') === true;
  useMarks(near.body, isOwn, marks);
  const shared = useMemo<Shared>(
    () => ({
      opens: onOpen ? 'open' : contentOf && 'card',
      wide: isWide,
      menu: actions && menu,
      tip,
      signTip: `${tip}sign`,
    }),
    // oxlint-disable-next-line react/exhaustive-deps -- only if they are there
    [onOpen === undefined, contentOf === undefined, actions === undefined, isWide, menu, tip],
  );
  const now: Now = {
    shared,
    current: shown,
    holds: shown !== current,
    stop,
    renaming,
    opened: openIds,
    contentOf,
    onClose: toggleCard,
    openerOf,
    buttonsOf: isWide ? buttonsOf : undefined,
    gone,
  };

  return (
    // The engine gives it the focus if the row with the focus goes away.
    <div
      {...rest}
      ref={joined}
      className={cx('nd-items', className)}
      data-fits={fits ? (pieces.length > 3 ? 'many' : 'few') : undefined}
      data-wide={isWide ? '' : undefined}
      data-marks={isMarked ? '' : undefined}
      tabIndex={-1}
    >
      {/* It is the first child, so its focus comes before the one of `useRowFocus`: that one looks for a different row. */}
      {gone && lefts.length > 0 ? <gone.LeftWatch list={left} /> : null}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- one listener for the buttons in it */}
      <ul
        ref={near.body}
        className="nd-items-list nd"
        // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari says it only with a role if there are no points
        role="list"
        aria-label={label}
        onClick={press}
        onDoubleClick={({ target }) => {
          const id =
            target instanceof Element
              ? target.closest<HTMLElement>('.nd-items-press')?.dataset['key']
              : undefined;
          if (id !== undefined && target instanceof Element && isOwn(target)) startRename(id);
        }}
        onKeyDown={keyDown}
        onFocus={({ target }) => {
          if (!(target instanceof HTMLElement && isOwn(target))) return;
          const key =
            target.dataset['act'] === 'button' ? rowOf(target) : (headOf(target) ?? target.dataset['key']);
          if (key !== undefined) setFocused(key);
        }}
      >
        {inPage.map((piece) => pieceOf(piece, now, words.rowsIn))}
      </ul>
      {pieces.length === 0 ? <div className="nd-items-empty nd">{empty}</div> : null}
      <ListTip
        name={shared.tip}
        onlyIfCut={!tipOf}
        // A wide row has no place beside it.
        side={isWide ? 'bottom' : 'right'}
        anchorOf={isWide ? titleOf : undefined}
        // The facts are about the row in the list. Without them, the tooltip also shows the wide words that are cut.
        partOf={isWide && tipOf ? listPartOf : undefined}
        textOf={cutText}
        factsOf={tipOf && ((row) => tipOf(row.getAttribute('data-key') ?? ''))}
      />
      <ListTip name={shared.signTip} side="top" textOf={(sign) => sign.getAttribute('data-name') ?? ''} />
      {actions ? (
        <RowTools
          list={near.body}
          menu={menu}
          actionsOf={actions}
          size="tiny"
          more="alone"
          onAction={(value, id) => onAction?.(value, id)}
        />
      ) : null}
    </div>
  );
});

const noFolds: RowFolds = new Set();
const noneLeft: readonly Left[] = [];

const titleOf = (row: Element): Element | null => row.querySelector('.nd-items-name');
/** The press of a wide row has its second part as a padding. The place of the time and the arrow is in the first one. */
const listPartOf = (row: Element): TipPart => {
  const { left, right } = row.getBoundingClientRect();
  const { direction, paddingInlineEnd } = getComputedStyle(row);
  const beside = Math.max(Number.parseFloat(paddingInlineEnd) - 10, 0);
  return direction === 'rtl' ? { left: left + beside, right } : { left, right: right - beside };
};
const cutText = (row: Element): string =>
  cutParts(row)
    .map(({ textContent }) => textContent)
    .join(' · ');

const sectionsOf = (
  sections: readonly RowSection[] | undefined,
  rows: readonly RowItem[] | undefined,
): readonly RowSection[] => sections ?? [{ id: '', title: '', rows: rows ?? [] }];

/** The rows that are there already keep their order. */
function holdSections(last: readonly RowSection[], next: readonly RowSection[]): readonly RowSection[] {
  const old = new Map(last.map((section) => [section.id, section.rows]));
  return next.map((section) => {
    const before = old.get(section.id);
    const rows = before ? holdRows(before, section.rows) : section.rows;
    return rows === section.rows ? section : { ...section, rows };
  });
}

/** The old object for each row and section with the same content. A change in one row draws only this row. */
function keepSections(last: readonly RowSection[], next: readonly RowSection[]): readonly RowSection[] {
  const old = new Map(last.map((section) => [section.id, section]));
  return keepList(
    last,
    next.map((section) => {
      const before = old.get(section.id);
      if (!before) return section;
      const now = { ...section, rows: keepRows(before.rows, section.rows) };
      return now.rows === before.rows && sameValue({ ...now, rows: 0 }, { ...before, rows: 0 })
        ? before
        : now;
    }),
  );
}

function keepRows(last: readonly RowItem[], next: readonly RowItem[]): readonly RowItem[] {
  if (last === next) return last;
  const old = new Map(last.map((row) => [row.id, row]));
  return keepList(
    last,
    next.map((row) => {
      const before = old.get(row.id);
      if (!before) return row;
      const rows = row.rows && before.rows ? keepRows(before.rows, row.rows) : row.rows;
      const now = rows === row.rows ? row : { ...row, rows };
      return now.rows === before.rows && sameValue({ ...now, rows: 0 }, { ...before, rows: 0 })
        ? before
        : now;
    }),
  );
}

const keepList = <Item,>(last: readonly Item[], next: readonly Item[]): readonly Item[] =>
  last.length === next.length && last.every((item, at) => item === next[at]) ? last : next;

const canFold = (stop: RowStop | undefined): boolean => stop?.kind === 'head' && stop.section.folds === true;

/** The title that has the button of the application with this element in it. */
const headOf = (element: Element): string | undefined =>
  element.closest('.nd-items-action')?.parentElement?.querySelector<HTMLElement>(':scope > [data-key]')
    ?.dataset['key'];

/** The button of a title belongs to the stop of the list. A title that does not fold is no stop, so there its rows are. */
const isNear = ({ folds, rows }: RowSection, key: string, stop: string | undefined): boolean =>
  folds ? key === stop : rows.length === 0 || (stop !== undefined && hasRow(rows, stop));

/** A row gets only what is for it, so a different current row draws two rows. */
function pieceOf(piece: RowPiece, now: Now, rowsIn: (title: string) => string, inCard = false): ReactElement {
  if (piece.kind === 'head')
    return (
      <Head
        key={piece.key}
        section={piece.section}
        open={piece.open}
        tight={piece.tight}
        stop={piece.key === now.stop}
        reach={piece.section.action !== undefined && isNear(piece.section, piece.key, now.stop)}
      />
    );
  if (piece.kind !== 'row') return <Ground key={piece.key} piece={piece} now={now} rowsIn={rowsIn} />;
  const { key, row, open } = piece;
  const isChild = inCard && piece.level > 0;
  const level = Math.min(inCard ? Math.max(piece.level - 1, 0) : piece.level, 6);
  if (now.gone && row instanceof now.gone.LeftRow)
    return (
      <Gone
        key={key}
        row={row}
        isChild={isChild}
        level={level}
        stop={key === now.stop}
        wide={now.shared.wide}
      />
    );
  const isOpen = now.opened.has(key) && (now.shared.opens === 'open' || opensInPlace(row));
  return (
    <Row
      key={key}
      row={row}
      isChild={isChild}
      level={level}
      foldsAt={open === undefined ? undefined : inCard ? 'end' : 'start'}
      open={open}
      current={key !== now.current ? undefined : now.holds ? 'location' : 'true'}
      stop={key === now.stop}
      shared={now.shared}
      rename={now.renaming?.id === key ? now.renaming.field : undefined}
      // Only an open row gets them, so a new function draws no other row again.
      contentOf={isOpen ? now.contentOf : undefined}
      onClose={isOpen ? now.onClose : undefined}
      openerOf={isOpen && now.shared.opens === 'open' ? now.openerOf : undefined}
      buttons={now.buttonsOf?.(key)}
    />
  );
}

function Ground({
  piece: { kind, tight, pieces },
  now,
  rowsIn,
}: {
  piece: RowGround;
  now: Now;
  rowsIn: (title: string) => string;
}): ReactElement {
  const [head] = pieces;
  const name =
    head?.kind === 'head' ? head.section.title : head?.kind === 'row' ? rowsIn(head.row.title) : undefined;
  return (
    <li className="nd-items-ground nd" data-kind={kind} data-tight={tight ? '' : undefined}>
      {/* oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari says it only with a role */}
      <ul className="nd-items-inner nd" role="list" aria-label={name}>
        {pieces.map((piece) => pieceOf(piece, now, rowsIn, kind === 'card'))}
      </ul>
    </li>
  );
}

const Head = memo(function Head({
  section: { id, title, icon, count, countTone, folds, look, action },
  open,
  tight,
  stop,
  reach,
}: {
  section: RowSection;
  open: boolean;
  tight: boolean;
  stop: boolean;
  /** The Tab key goes to the button of the application. */
  reach: boolean;
}): ReactElement {
  const fold = folds ? open ? <ChevronDownIcon /> : <ChevronRightIcon /> : null;
  const end =
    count === undefined ? null : (
      <span className="nd-items-count nd" data-tone={countTone && oneOf(countTone, countTones, 'work')}>
        {count}
      </span>
    );
  const content =
    look === 'card' ? (
      <>
        {fold || icon ? (
          <span className="nd-items-sign nd" data-both={fold && icon ? '' : undefined}>
            {icon ? <span className="nd-items-icon nd">{icon}</span> : null}
            {fold ? <span className="nd-items-arrow nd">{fold}</span> : null}
          </span>
        ) : null}
        <span className="nd-items-label nd" dir="auto">
          {title}
        </span>{' '}
        {end}
      </>
    ) : (
      <>
        {fold}
        {icon}
        {title}
        {end}
      </>
    );
  return (
    <li
      className="nd-items-head nd"
      data-tight={tight ? '' : undefined}
      data-action={action ? '' : undefined}
      data-card={look === 'card' ? (folds ? 'folds' : '') : undefined}
    >
      {folds ? (
        <button
          type="button"
          className="nd-items-title nd"
          data-act="fold"
          data-key={headKey(id)}
          aria-expanded={open}
          tabIndex={stop ? 0 : -1}
        >
          {content}
        </button>
      ) : (
        <span className="nd-items-title nd">{content}</span>
      )}
      {action ? <HeadAction reach={reach}>{action}</HeadAction> : null}
    </li>
  );
});

const countTones = ['attention', 'work'] as const;

/** The button of the application in a title. The list is one stop of the Tab key, so the button is one only with its title. */
function HeadAction({ reach, children }: { reach: boolean; children: ReactElement }): ReactElement {
  const box = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return undefined;
    const write = (): void => {
      for (const control of element.querySelectorAll<HTMLElement>('button, a[href], [tabindex]'))
        control.tabIndex = reach ? 0 : -1;
    };
    write();
    // The application can draw a different button there by itself, for example when the code of its menu is here.
    const changes = new MutationObserver(write);
    changes.observe(element, { childList: true, subtree: true });
    return () => changes.disconnect();
  }, [reach]);
  return (
    <span ref={box} className="nd-items-action nd">
      {children}
    </span>
  );
}

const Row = memo(function Row({
  row,
  isChild,
  level,
  foldsAt,
  open,
  current,
  stop,
  shared: { opens, wide, menu, tip, signTip },
  rename,
  contentOf,
  onClose,
  openerOf,
  buttons,
}: {
  row: RowItem;
  /** It is below the head of a card: one line, with the point in the place of the tile. */
  isChild: boolean;
  level: number;
  foldsAt: 'start' | 'end' | undefined;
  open: boolean | undefined;
  current: 'true' | 'location' | undefined;
  stop: boolean;
  shared: Shared;
  rename: RowRename | undefined;
  contentOf: ((id: string) => ReactNode) | undefined;
  onClose: ((id: string) => void) | undefined;
  openerOf: ((id: string) => HTMLElement | null) | undefined;
  buttons: RowButtons;
}): ReactElement {
  const words = useWords();
  const { id, title, point, detail, state, end, since, signs, meter, strong, href } = row;
  const tile = point ? undefined : row.tile;
  const mark = point ?? tile;
  const markName = mark?.label === '' ? undefined : mark?.label;
  // A row with rows below it opens and closes these.
  const hasCard = opens === 'card' && opensInPlace(row);
  const acts = opens === 'open' || href !== undefined;
  const hasButtons = typeof buttons === 'object' && buttons.length > 0;
  // The spaces are for a screen reader. Without them, it reads two parts as one word.
  const content = (
    <>
      {point ? (
        <span
          className="nd-items-point nd"
          aria-hidden
          data-tone={oneOf(point.tone, pointTones, 'neutral')}
          {...(markName && { [tipAttribute]: signTip, 'data-name': markName })}
        />
      ) : null}
      {tile && !isChild ? (
        <Tile
          src={tile.src}
          series={tile.series}
          icon={tile.icon}
          text={tile.text}
          className="nd-items-tile nd"
          {...(markName && { [tipAttribute]: signTip, 'data-name': markName })}
        />
      ) : null}
      {rename ? (
        <RowInput {...rename} />
      ) : (
        <span className="nd-items-name nd" dir="auto">
          {title}
        </span>
      )}{' '}
      {state ? <State state={state} of={markName} /> : null}
      {detail === undefined || state ? null : (
        <span className="nd-items-detail nd" dir="auto">
          {detail}
        </span>
      )}{' '}
      {/* The name of the state says it too. */}
      {markName && !state ? <span className="nd-hidden nd">{markName}</span> : null}{' '}
      {meter || signs?.length ? (
        <Last meter={meter} signs={signs} tip={signTip} boxed={wide && !hasButtons} />
      ) : null}{' '}
      {end === undefined ? null : <span className="nd-items-end nd">{end}</span>}{' '}
      {since === undefined ? null : <Since since={since} />}
      {wide ? <WideWords wide={row.wide} isChild={isChild} /> : null}
    </>
  );
  const areaOf = menu?.area(id);
  const looks = {
    className: 'nd-items-press nd',
    'data-lines': hasLines(row) && !isChild ? 2 : undefined,
    'data-tile': tile && !isChild ? '' : undefined,
    'data-point': point && '',
    'data-tone': state && oneOf(state.tone, stateTones, 'work'),
  };
  const own = {
    ...looks,
    'data-key': id,
    [tipAttribute]: tip,
    tabIndex: stop ? 0 : -1,
    'aria-current': current,
    // On the content of an open row, the right button belongs to the browser: a person copies a text there.
    ...(contentOf && areaOf),
  };
  const FoldIcon = open ? ChevronDownIcon : ChevronRightIcon;
  return (
    <li
      className="nd-items-row nd"
      data-child={isChild ? '' : undefined}
      data-strong={strong ? '' : undefined}
      data-level={level || undefined}
      data-folds={foldsAt}
      data-open={open ? '' : undefined}
      data-current={current && ''}
      data-opened={contentOf && (point ? 'point' : tile && !isChild ? 'tile' : '')}
      data-wide={
        wide
          ? hasButtons
            ? 'buttons'
            : state && !isChild && row.wide?.lines?.length
              ? state.tone === 'attention'
                ? 'asks'
                : 'state'
              : ''
          : undefined
      }
      {...(menu && { [rowAttribute]: id, ...(contentOf ? undefined : areaOf) })}
    >
      {rename ? (
        <div {...looks}>{content}</div>
      ) : href === undefined ? (
        <button
          type="button"
          {...own}
          data-act={hasCard ? 'card' : acts ? 'open' : foldsAt && 'fold'}
          aria-expanded={hasCard ? contentOf !== undefined : acts ? undefined : open}
        >
          {content}
        </button>
      ) : (
        <a href={safeHref(href)} {...own} data-act="open">
          {content}
        </a>
      )}
      {foldsAt === undefined ? null : acts ? (
        <button
          type="button"
          className="nd-items-fold nd"
          data-act="fold"
          data-fold={id}
          tabIndex={-1}
          aria-expanded={open}
          aria-label={words.rowsIn(title)}
        >
          <FoldIcon />
        </button>
      ) : (
        // The press on the row does the same.
        <span className="nd-items-fold nd" data-act="fold" data-fold={id}>
          <FoldIcon />
        </span>
      )}
      {wide ? <WideSlot title={title} buttons={buttons} meter={meter} stop={stop} tip={signTip} /> : null}
      {contentOf ? (
        <OpenCard
          onClose={() => onClose?.(id)}
          {...(openerOf && { opener: () => openerOf(id), label: title })}
        >
          {contentOf(id)}
        </OpenCard>
      ) : null}
    </li>
  );
}, sameValue);

const stateTones = ['work', 'attention', 'danger', 'success'] as const;
const pointTones = [...stateTones, 'neutral'] as const;

/** As `dir="auto"` does it: the first letter with a direction decides. */
const wayOf = (text: string): 'ltr' | 'rtl' =>
  /^[^\p{L}]*(?=\p{L})[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/u.test(text) ? 'rtl' : 'ltr';

/** The eye sees the reason, and a screen reader also hears the state and the name of the tile. */
function State({
  state: { label, text = label, more },
  of,
}: {
  state: RowState;
  of: string | undefined;
}): ReactElement {
  // The point can say the same as the state.
  const all = [...new Set([label, text, more, of])].filter((part) => part !== undefined);
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the point and the words are one sign
    <span className="nd-items-state nd" dir={wayOf(text)} role="img" aria-label={all.join(', ')}>
      {text}
      {more === undefined ? null : <span className="nd-items-more nd"> {more}</span>}
    </span>
  );
}

/** The end of the last line. It is one sign, so that a row has few elements. */
function Last({
  meter,
  signs,
  tip,
  boxed,
}: Pick<RowItem, 'meter' | 'signs'> & {
  tip: string;
  /** The meter stands beside the row too, and only one of the two shows: it is in a box that can go away. */
  boxed: boolean;
}): ReactElement {
  const name = [meter?.text, ...(signs ?? []).map(({ label }) => label)]
    .filter((part) => part !== undefined)
    .join(', ');
  const bar = meter && (
    <>
      <SegmentMeter decorative sorted size="s" states={meter.states} items={meter.items} />
      {meter.text}
    </>
  );
  return (
    <span
      className="nd-items-last nd"
      {...(name === ''
        ? { 'aria-hidden': true }
        : { role: 'img', 'aria-label': name, 'data-name': name, [tipAttribute]: tip })}
    >
      {boxed && meter ? <span className="nd-items-meter nd">{bar}</span> : bar}
      {signs?.map(({ label, icon, text }) => (
        <Fragment key={label}>{icon ?? text}</Fragment>
      ))}
    </span>
  );
}

/** How long ago, for example "now", "5m" or "3d". It changes at most one time in a minute. */
function Since({ since }: { since: Moment }): ReactElement {
  const { locale, durationUnits: units } = useWords();
  const time = timeOf(since);
  const text = useMemo<ClockText>(
    () => ({
      read: (now) => {
        if (!Number.isFinite(time)) return '';
        const minutes = -minutesTo(time, now);
        if (minutes <= 0) return ago(locale, true).format(0, 'second');
        if (minutes < hour) return String(minutes) + units.minute;
        if (minutes < day) return String(Math.trunc(minutes / hour)) + units.hour;
        return String(Math.trunc(minutes / day)) + units.day;
      },
      next: (now) => nextChange(time, now, Infinity),
    }),
    [time, locale, units],
  );
  // The server does not know the clock of the reader.
  const shown = useClock(text, '');
  return (
    <time
      className="nd-items-time nd"
      dateTime={Number.isFinite(time) ? new Date(time).toISOString() : undefined}
    >
      {shown}
    </time>
  );
}
