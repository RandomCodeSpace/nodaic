'use client';

import {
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
import { Dot } from './dot.tsx';
import { ChevronDownIcon, ChevronRightIcon } from './icons.tsx';
import { GroupMeter } from './meters.tsx';
import { timeOf, type Moment } from './moment.ts';
import type { NativeProps } from './native-props.ts';
import { nearMemory, type NearMemory, type NearPlace } from './near-view.ts';
import { oneOf } from './one-of.ts';
import { watchClicks } from './press-guard.ts';
import { RowInput, type RowRename } from './row-input.tsx';
import { RowTools, rowAttribute, type ItemAction } from './row-tools.tsx';
import {
  headKey,
  rowByLetters,
  rowPlanner,
  shownRow,
  type RowFolds,
  type RowGround,
  type RowItem,
  type RowPart,
  type RowPiece,
  type RowSection,
  type RowSign,
  type RowStop,
} from './rows-plan.ts';
import { safeHref } from './safe-href.ts';
import { sameValue } from './same-value.ts';
import { useMenu, type MenuLink } from './shared-menu.tsx';
import { holdRows, watchUse } from './steady-order.ts';
import { Tile } from './tile.tsx';
import { toneOrNone } from './tone.ts';
import { cutParts, tipAttribute } from './tooltip-control.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useNearView } from './use-near-view.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface RowsControl {
  /** Brings a row into view. `false`: it is not in the list, or closed. */
  goTo: (id: string) => boolean;
  /** Puts the field for a new name into a row, for example from its menu. `false`: this row gets none now. */
  rename: (id: string) => boolean;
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
  /** A press on a row. A press for a new tab goes to the browser. */
  onOpen?: ((id: string) => void) | undefined;
  /**
   * What a person can do with a row. It is asked only when somebody wants to do something. The ones with an icon are in the
   * row while the pointer or the focus is on it. All are in the menu: right click, long press, or the key for the menu.
   */
  actions?: ((id: string) => readonly ItemAction[]) | undefined;
  onAction?: ((action: string, id: string) => void) | undefined;
  rename?: RowsRename | undefined;
  /** A row that has rows below it is a card together with them. */
  cards?: boolean | undefined;
  /** A name for this list. It then keeps its place, and what is open, for the next visit. */
  memory?: string | undefined;
  /** What stands in a list without rows. */
  empty?: ReactNode;
  control?: Ref<RowsControl> | undefined;
}

export type RowsProps<Label extends string = string> = RowsBase<Label> &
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
  get place(): NearPlace | undefined {
    return this.#place;
  }
  get folds(): RowFolds {
    return this.#folds;
  }
  keepPlace(place: NearPlace): void {
    this.#place = place;
  }
  keepFolds(folds: RowFolds): void {
    this.#folds = folds;
  }
}

const visits = new Map<string, Visit>();
function visitOf(name: string | undefined): Visit {
  const visit = (name !== undefined && visits.get(name)) || new Visit();
  if (name !== undefined) visits.set(name, visit);
  return visit;
}

/** The heights of the CSS, in pixels for a letter of 16. */
function heightOf(piece: RowPiece, finger: boolean): number {
  if (piece.kind === 'head') return (finger && piece.section.folds ? 44 : 28) + (piece.tight ? 0 : 8);
  if (piece.kind === 'row') {
    const own = (piece.row.detail === undefined ? 32 : 52) + (piece.row.meter ? 10 : 0);
    return finger ? Math.max(own, 44) : own;
  }
  const inside = piece.pieces.reduce((sum, one) => sum + heightOf(one, finger), 8);
  return inside + (piece.kind === 'tray' ? 10 : piece.tight ? 6 : 12);
}

const guess = (piece: RowPiece): number => heightOf(piece, matchMedia('(pointer: coarse)').matches);
const keyOf = (piece: RowPiece): string => piece.key;

/** What is the same for all rows of a list. */
interface Shared {
  /** A press on a row does something. If not, it opens and closes the rows below it. */
  opens: boolean;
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
    onOpen,
    actions,
    onAction,
    rename,
    cards = false,
    memory,
    empty,
    control,
    className,
    ...rest
  }: RowsProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  useScrollMark();
  useEffect(() => watchClicks(), []);
  const [visit] = useState(() => visitOf(memory));
  const [folds, setFolds] = useState(visit.folds);
  const [planner] = useState(rowPlanner);
  const menu = useMenu();
  const tip = useId();
  const words = useWords();

  // While a person uses the list, the rows that they know keep their order.
  const [inUse, setInUse] = useState(false);
  const given = sections ?? rows;
  const [kept, setKept] = useState(() => ({ given, inUse, sections: sectionsOf(sections, rows) }));
  let list = kept.sections;
  if (kept.given !== given || kept.inUse !== inUse) {
    const next = sectionsOf(sections, rows);
    list = keepSections(kept.sections, inUse ? holdSections(kept.sections, next) : next);
    setKept({ given, inUse, sections: list });
  }
  const { pieces, stops } = useMemo(() => planner(list, folds, cards), [planner, list, folds, cards]);

  const near = useNearView<RowPiece, HTMLDivElement, HTMLUListElement>({
    items: pieces,
    keyOf,
    guess,
    start: visit.place,
    memory: visit.near,
    onRest: () => {
      visit.keepPlace(near.control.place());
    },
  });
  const { first, end } = near.range;
  const joined = useJoinedRef(near.view, ref);
  useEffect(() => (near.view.current ? watchUse(near.view.current, setInUse) : undefined), [near.view]);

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
    const now = new Set(folds);
    if (!now.delete(key)) now.add(key);
    visit.keepFolds(now);
    setFolds(now);
  };

  /** The control of a row or a title in the page. */
  const controlOf = (key: string): HTMLElement | null =>
    near.body.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`) ?? null;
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

  const [renames, setRenames] = useState<string>();
  const startRename = (id: string): boolean => {
    const known = stops.some(({ stop: one }) => one.kind === 'row' && one.key === id);
    if (!rename || !known || rename.can?.(id) === false) return false;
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
  useImperativeHandle(control, () => ({ goTo, rename: startRename }));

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
    const own = target instanceof HTMLElement ? target.dataset['key'] : undefined;
    const at = own === undefined ? -1 : stops.findIndex(({ stop: one }) => one.key === own);
    const one = stops[at]?.stop;
    if (!one || event.ctrlKey || event.metaKey || event.altKey) return;
    const go = (from: number, step: 1 | -1): void => {
      let next = from;
      // A title that does not fold has no control.
      while (stops[next]?.stop.kind === 'head' && !canFold(stops[next]?.stop)) next += step;
      focus(stops[next]?.stop.key);
    };
    const isEnd = key === 'ArrowLeft' || key === 'ArrowRight';
    const opens =
      isEnd && (key === 'ArrowRight') !== (getComputedStyle(event.currentTarget).direction === 'rtl');
    if (key === 'ArrowDown') go(at + 1, 1);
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
    if (!part) return;
    const id = part.dataset['key'] ?? part.dataset['fold'] ?? '';
    if (part.dataset['act'] === 'fold') {
      toggle(id);
      return;
    }
    if (part instanceof HTMLAnchorElement && (event.ctrlKey || event.metaKey || event.shiftKey)) return;
    if (!onOpen) return;
    event.preventDefault();
    onOpen(id);
  };

  const shared = useMemo<Shared>(
    () => ({
      opens: onOpen !== undefined,
      menu: actions && menu,
      tip,
      signTip: `${tip}sign`,
    }),
    // oxlint-disable-next-line react/exhaustive-deps -- only if they are there
    [onOpen === undefined, actions === undefined, menu, tip],
  );
  const now: Now = { shared, current: shown, holds: shown !== current, stop, renaming };

  return (
    // The engine gives it the focus if the row with the focus goes away.
    <div {...rest} ref={joined} className={cx('nd-items', className)} tabIndex={-1}>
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
          if (id !== undefined) startRename(id);
        }}
        onKeyDown={keyDown}
        onFocus={({ target }) => {
          const key = target instanceof HTMLElement ? target.dataset['key'] : undefined;
          if (key !== undefined) setFocused(key);
        }}
      >
        {inPage.map((piece) => pieceOf(piece, now, words.rowsIn))}
      </ul>
      {pieces.length === 0 ? <div className="nd-items-empty nd">{empty}</div> : null}
      <ListTip name={shared.tip} onlyIfCut side="right" textOf={cutText} />
      <ListTip name={shared.signTip} side="top" textOf={(sign) => sign.getAttribute('aria-label') ?? ''} />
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
      />
    );
  if (piece.kind !== 'row') return <Ground key={piece.key} piece={piece} now={now} rowsIn={rowsIn} />;
  const { key, row, level, open } = piece;
  return (
    <Row
      key={key}
      row={row}
      level={Math.min(inCard ? Math.max(level - 1, 0) : level, 6)}
      foldsAt={open === undefined ? undefined : inCard && level === 0 ? 'end' : 'start'}
      open={open}
      current={key !== now.current ? undefined : now.holds ? 'location' : 'true'}
      stop={key === now.stop}
      shared={now.shared}
      rename={now.renaming?.id === key ? now.renaming.field : undefined}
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
  section: { id, title, icon, count, folds },
  open,
  tight,
  stop,
}: {
  section: RowSection;
  open: boolean;
  tight: boolean;
  stop: boolean;
}): ReactElement {
  const content = (
    <>
      {folds ? open ? <ChevronDownIcon /> : <ChevronRightIcon /> : null}
      {icon}
      {title}
      {count === undefined ? null : <span className="nd-items-count nd">{count}</span>}
    </>
  );
  return (
    <li className="nd-items-head nd" data-tight={tight ? '' : undefined}>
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
    </li>
  );
});

const Row = memo(function Row({
  row,
  level,
  foldsAt,
  open,
  current,
  stop,
  shared: { opens, menu, tip, signTip },
  rename,
}: {
  row: RowItem;
  level: number;
  foldsAt: 'start' | 'end' | undefined;
  open: boolean | undefined;
  current: 'true' | 'location' | undefined;
  stop: boolean;
  shared: Shared;
  rename: RowRename | undefined;
}): ReactElement {
  const words = useWords();
  const { id, title, tile, mark, note, detail, end, since, signs, fresh, meter, look, href } = row;
  const acts = opens || href !== undefined;
  const content = (
    <>
      {tile ? <Tile {...tile} icon={tile.icon} text={tile.text} className="nd-items-tile nd" /> : null}
      {mark ? (
        <span
          className="nd-items-mark nd"
          data-tone={toneOrNone(mark.tone)}
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an icon of a font is no picture file
          role="img"
          aria-label={mark.label}
        >
          {mark.icon}
        </span>
      ) : null}
      {rename ? <RowInput {...rename} /> : <span className="nd-items-name nd">{title}</span>}
      {/* The spaces are for a screen reader. Without them, it reads two parts as one word. */}
      {note === undefined || rename ? null : (
        <>
          {' '}
          <span className="nd-items-note nd">{note}</span>
        </>
      )}
      {detail === undefined ? null : partsOf(detail).map((part) => <Part key={part.text} part={part} />)}{' '}
      {fresh === undefined ? null : <Dot tone="info" label={fresh} className="nd-items-sign nd" />}
      {signs?.map((sign) => (
        <Sign key={sign.label} sign={sign} tip={signTip} />
      ))}{' '}
      {end === undefined ? null : <Part part={typeof end === 'string' ? { text: end } : end} atEnd />}
      {since === undefined ? null : <Since since={since} />}
      {meter ? <GroupMeter decorative {...meter} className="nd-items-meter nd" /> : null}
    </>
  );
  const looks = {
    className: 'nd-items-press nd',
    'data-start': tile ? (mark ? 'both' : 'tile') : mark ? 'mark' : undefined,
    'data-lines': detail === undefined ? undefined : 2,
  };
  const own = {
    ...looks,
    'data-key': id,
    [tipAttribute]: tip,
    tabIndex: stop ? 0 : -1,
    'aria-current': current,
  };
  const FoldIcon = open ? ChevronDownIcon : ChevronRightIcon;
  return (
    <li
      className="nd-items-row nd"
      data-look={
        look === undefined ? undefined : oneOf<RowItem['look']>(look, ['strong', 'quiet'], undefined)
      }
      data-level={level || undefined}
      data-folds={foldsAt}
      data-open={open ? '' : undefined}
      data-current={current && ''}
      data-meter={meter && ''}
      {...(menu ? { [rowAttribute]: id, ...menu.area(id) } : undefined)}
    >
      {rename ? (
        <div {...looks}>{content}</div>
      ) : href === undefined ? (
        <button
          type="button"
          {...own}
          data-act={acts ? 'open' : foldsAt && 'fold'}
          aria-expanded={acts ? undefined : open}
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
    </li>
  );
});

const isQuiet = ({ live, tone }: RowPart): boolean => !live && tone === undefined;

/** Quiet words that stand together are one text, so that they are cut one time. */
function partsOf(detail: string | readonly RowPart[]): readonly RowPart[] {
  if (typeof detail === 'string') return [{ text: detail }];
  const parts: RowPart[] = [];
  for (const part of detail) {
    const last = parts.at(-1);
    if (last && isQuiet(last) && isQuiet(part))
      parts[parts.length - 1] = { text: `${last.text} · ${part.text}` };
    else parts.push(part);
  }
  return parts;
}

/** A longer text can need more room than the row has. Only this one gets a cut, because each cut costs in each picture. */
const long = 20;

function Part({
  part: { text, tone, live },
  atEnd = false,
}: {
  part: RowPart;
  atEnd?: boolean;
}): ReactElement {
  const own = toneOrNone(tone ?? (live ? 'work' : undefined));
  return (
    <>
      {' '}
      <span
        className={cx('nd-items-part', atEnd && 'nd-items-end')}
        data-tone={own}
        data-live={live ? '' : undefined}
        data-cut={(own === undefined && !atEnd) || text.length > long ? '' : undefined}
      >
        {text}
      </span>
    </>
  );
}

function Sign({ sign: { icon, text, tone, label }, tip }: { sign: RowSign; tip: string }): ReactElement {
  return (
    <span
      className="nd-items-sign nd"
      data-text={text === undefined ? undefined : ''}
      data-tone={toneOrNone(tone)}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an icon of a font is no picture file
      role="img"
      aria-label={label}
      {...{ [tipAttribute]: tip }}
    >
      {icon ?? text}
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
