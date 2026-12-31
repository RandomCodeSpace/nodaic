'use client';

import {
  memo,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import { countText } from './count-text.ts';
import { Duration } from './duration.tsx';
import { ChevronDownIcon, ChevronRightIcon } from './icons.tsx';
import { nearMemory, type NearMemory, type NearPlace } from './near-view.ts';
import { watchClicks } from './press-guard.ts';
import { RowTools, rowAttribute, type ItemAction } from './row-tools.tsx';
import {
  headKey,
  rowPlanner,
  type RowFolds,
  type RowItem,
  type RowPart,
  type RowPiece,
  type RowSection,
} from './rows-plan.ts';
import { sameValue } from './same-value.ts';
import { useMenu, type MenuLink } from './shared-menu.tsx';
import { useNearView } from './use-near-view.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { useWords } from './words.tsx';

export interface RowsControl {
  /** Brings a row into view. `false`: it is not in the list, or closed. */
  goTo: (id: string) => boolean;
}

interface RowsBase {
  /** The name of the list for a screen reader. */
  label: string;
  /** The row of what is open now. */
  current?: string | undefined;
  /** A press on a row. A press for a new tab goes to the browser. */
  onOpen?: ((id: string) => void) | undefined;
  /** What a person can do with a row. It is asked only when somebody wants to do something. */
  actions?: ((id: string) => readonly ItemAction[]) | undefined;
  onAction?: ((action: string, id: string) => void) | undefined;
  /** With one line, the detail is only for a screen reader and in the title of the row. */
  lines?: 1 | 2 | undefined;
  /** A name for this list. It then keeps its place, and what is open, for the next visit. */
  memory?: string | undefined;
  /** What stands in a list without rows. */
  empty?: ReactNode;
  control?: Ref<RowsControl> | undefined;
}

export type RowsProps = RowsBase &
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

/** The heights of the CSS, in pixels for a letter of 16. The list measures the real ones. */
const guessOf = (piece: RowPiece, lines: number): number =>
  piece.kind === 'head' ? 32 : lines === 2 && piece.row.detail !== undefined ? 42 : 28;

const keyOf = (piece: RowPiece): string => piece.key;

/**
 * A list from data: threads, files, checks, results. It draws only what is near the view, so it can have thousands of rows.
 * It needs a place with a height, and it scrolls itself.
 */
export function Rows({
  label,
  rows,
  sections,
  current,
  onOpen,
  actions,
  onAction,
  lines = 2,
  memory,
  empty,
  control,
}: RowsProps): ReactElement {
  useScrollMark();
  useEffect(() => watchClicks(), []);
  const [visit] = useState(() => visitOf(memory));
  const [folds, setFolds] = useState(visit.folds);
  const [plan] = useState(rowPlanner);
  const menu = useMenu();

  const given = sections ?? rows;
  const [kept, setKept] = useState(() => ({ given, sections: sectionsOf(sections, rows) }));
  let list = kept.sections;
  if (kept.given !== given) {
    list = keepSections(kept.sections, sectionsOf(sections, rows));
    setKept({ given, sections: list });
  }
  const pieces = useMemo(() => plan(list, folds), [plan, list, folds]);

  const near = useNearView<RowPiece, HTMLDivElement, HTMLUListElement>({
    items: pieces,
    keyOf,
    guess: (piece) => guessOf(piece, lines),
    start: visit.place,
    memory: visit.near,
    onRest: () => {
      visit.keepPlace(near.control.place());
    },
  });
  const { first, end } = near.range;

  // One row is the stop of the Tab key: the last one with the focus, or the current one, or the first one in the page.
  const [focused, setFocused] = useState<string>();
  const inPage = pieces.slice(first, end);
  const has = (id: string | undefined): boolean => id !== undefined && inPage.some(({ key }) => key === id);
  const stop = has(focused) ? focused : has(current) ? current : inPage[0]?.key;

  const toggle = (key: string): void => {
    const now = new Set(folds);
    if (!now.delete(key)) now.add(key);
    visit.keepFolds(now);
    setFolds(now);
  };
  const goTo = (key: string): boolean => near.control.goTo(key, { to: undefined });
  useImperativeHandle(control, () => ({ goTo }));

  /** The control of a piece in the page. */
  const controlOf = (key: string): HTMLElement | null =>
    near.body.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`) ?? null;
  const focus = (piece: RowPiece | undefined): void => {
    if (!piece) return;
    goTo(piece.key);
    controlOf(piece.key)?.focus({ preventScroll: true });
  };
  const keyDown = (event: KeyboardEvent): void => {
    const { key, target } = event;
    const own = target instanceof HTMLElement ? target.dataset['key'] : undefined;
    const at = own === undefined ? -1 : pieces.findIndex((piece) => piece.key === own);
    const piece = pieces[at];
    if (!piece || event.ctrlKey || event.metaKey || event.altKey) return;
    if (key === 'ArrowDown') focus(pieces[at + 1]);
    else if (key === 'ArrowUp') focus(pieces[at - 1]);
    else if (key === 'Home') focus(pieces[0]);
    else if (key === 'End') focus(pieces.at(-1));
    else if (key === 'ArrowRight' && piece.open === false) toggle(piece.key);
    else if (key === 'ArrowLeft' && piece.open === true) toggle(piece.key);
    else if (key === 'ArrowLeft' && piece.kind === 'row' && piece.level > 0) {
      const { level } = piece;
      focus(pieces.slice(0, at).findLast((one) => one.kind === 'row' && one.level < level));
    } else return;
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

  return (
    <div ref={near.view} className="nd-items nd" data-lines={lines}>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- one listener for the buttons in it */}
      <ul
        ref={near.body}
        className="nd-items-list nd"
        aria-label={label}
        onClick={press}
        onKeyDown={keyDown}
        onFocus={({ target }) => {
          const key = target instanceof HTMLElement ? target.dataset['key'] : undefined;
          if (key !== undefined) setFocused(key);
        }}
      >
        {inPage.map((piece) =>
          piece.kind === 'head' ? (
            <Head key={piece.key} section={piece.section} open={piece.open} stop={piece.key === stop} />
          ) : (
            <Row
              key={piece.key}
              row={piece.row}
              level={piece.level}
              open={piece.open}
              current={piece.key === current}
              stop={piece.key === stop}
              opens={onOpen !== undefined}
              menu={actions && menu}
            />
          ),
        )}
      </ul>
      {pieces.length === 0 ? <div className="nd-items-empty nd">{empty}</div> : null}
      {actions ? (
        <RowTools
          list={near.body}
          menu={menu}
          actionsOf={actions}
          onAction={(value, id) => onAction?.(value, id)}
        />
      ) : null}
    </div>
  );
}

const sectionsOf = (
  sections: readonly RowSection[] | undefined,
  rows: readonly RowItem[] | undefined,
): readonly RowSection[] => sections ?? [{ id: '', title: '', rows: rows ?? [] }];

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

const Head = memo(function Head({
  section,
  open,
  stop,
}: {
  section: RowSection;
  open: boolean;
  stop: boolean;
}): ReactElement {
  const { id, title, count, rows, folds } = section;
  const content = (
    <>
      {title}
      <span className="nd-items-count nd">{count ?? countText(rows.length)}</span>
    </>
  );
  return (
    <li className="nd-items-head nd">
      {folds ? (
        <button
          type="button"
          className="nd-items-title nd"
          data-act="fold"
          data-key={headKey(id)}
          aria-expanded={open}
          tabIndex={stop ? 0 : -1}
        >
          {open ? <ChevronDownIcon /> : <ChevronRightIcon />}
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
  open,
  current,
  stop,
  opens,
  menu,
}: {
  row: RowItem;
  level: number;
  open: boolean | undefined;
  current: boolean;
  stop: boolean;
  /** A press on the row does something. If not, it opens and closes the rows below it. */
  opens: boolean;
  menu: MenuLink | undefined;
}): ReactElement {
  const words = useWords();
  const { id, title, mark, detail, end, since, look, href } = row;
  const acts = opens || href !== undefined;
  const content = (
    <>
      {mark ? (
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an icon of a font is no picture file
        <span className="nd-items-mark nd" data-tone={mark.tone} role="img" aria-label={mark.label}>
          {mark.icon}
        </span>
      ) : null}
      <span className="nd-items-name nd">{title}</span>
      {end !== undefined || since !== undefined ? (
        <span className="nd-items-end nd">
          {since === undefined ? end : <Duration since={since} short />}
        </span>
      ) : null}
      {detail === undefined ? null : (
        <span className="nd-items-detail nd">
          {typeof detail === 'string' ? detail : detail.map((part) => <Part key={part.text} part={part} />)}
        </span>
      )}
    </>
  );
  const own = {
    className: 'nd-items-press nd',
    'data-key': id,
    tabIndex: stop ? 0 : -1,
    'aria-current': current || undefined,
  };
  return (
    <li
      className="nd-items-row nd"
      data-look={look}
      data-level={level > 0 ? Math.min(level, 6) : undefined}
      data-folds={open === undefined ? undefined : ''}
      {...(menu ? { [rowAttribute]: id, ...menu.area(id) } : undefined)}
    >
      {open === undefined || !acts ? null : (
        <button
          type="button"
          className="nd-items-fold nd"
          data-act="fold"
          data-fold={id}
          tabIndex={-1}
          aria-expanded={open}
          aria-label={words.rowsIn(title)}
        >
          {open ? <ChevronDownIcon /> : <ChevronRightIcon />}
        </button>
      )}
      {href === undefined ? (
        <button
          type="button"
          {...own}
          data-act={acts ? 'open' : open === undefined ? undefined : 'fold'}
          aria-expanded={acts ? undefined : open}
        >
          {content}
        </button>
      ) : (
        <a href={href} {...own} data-act="open">
          {content}
        </a>
      )}
    </li>
  );
});

function Part({ part: { text, tone } }: { part: RowPart }): ReactElement {
  return (
    <span className="nd-items-part nd" data-tone={tone}>
      {text}
    </span>
  );
}
