'use client';

import {
  Button,
  ChevronRightIcon,
  IconButton,
  Prose,
  SharedMenu,
  useMenu,
  type NativeProps,
} from '@nodaic/ui';
import {
  areNumbers,
  copyText,
  cx,
  useInProse,
  useJoinedRef,
  useTableBox,
  withRef,
} from '@nodaic/ui/internal';
import {
  useDeferredValue,
  useId,
  useMemo,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { useEvent, useStartEffect } from '../use-value.ts';
import type { CellValue } from '../types.ts';
import { extentOf } from '../values.ts';
import { fieldColumns, textColumns } from './columns.ts';
import { copyCells, toMarkdown, toSheet } from './copy.ts';
import { lanesOf, pageSize, textOf, untouched, viewOf, type Group, type ViewState } from './core.ts';
import { HeadButton } from './head.tsx';
import { HeadMenu } from './head-menu.tsx';
import { MoreBar } from './more.tsx';
import { AnswerRow, type BarScale } from './row.tsx';
import type { AnswerColumn, AnswerHead, AnswerText } from './types.ts';
import { useAnswerWords } from './words.ts';
import { freeWidths, keepWidths } from './widths.ts';

/** The table marks the row with this key. With `onCurrentChange`, the first cell of each row is a button. */
type Current<Id> =
  | { current?: never; onCurrentChange?: never }
  | {
      current: Id | null | undefined;
      /** A second press on the current row gives `null`. */
      onCurrentChange?: (key: Id | null) => void;
    };

interface Base extends Omit<NativeProps<'table'>, 'children'> {
  /** The name of the table for a screen reader. */
  caption: Exclude<ReactNode, boolean | null | undefined>;
  /** For the numbers and the order of the texts. */
  locale?: string;
  /** The heads have buttons for the sort, the filter and the groups. A few rows need none. */
  controls?: boolean;
}

/** Rows of texts, as they are in Markdown. The key of a row is its place, and the first one is 0. */
type TextTable = Base &
  Current<number> & {
    columns: readonly AnswerHead[];
    rows: readonly (readonly AnswerText[])[];
    rowKey?: never;
  };

type KeyField<Row> = { [Field in keyof Row]: Row[Field] extends string ? Field : never }[keyof Row];

/** Rows with fields. */
type FieldTable<Row> = Base &
  Current<string> & {
    /** The first column names the row. Keep the same array between renders, and the same `rows` too. */
    columns: readonly AnswerColumn<NoInfer<Row>>[];
    rows: readonly Row[];
    /** A field with a unique text, or a function that gives the key of the row. */
    rowKey: KeyField<NoInfer<Row>> | ((row: NoInfer<Row>) => string);
  };

export type AnswerTableProps<Row = never> = TextTable | FieldTable<Row>;

type Key = string | number;

const noBars: ReadonlyMap<string, BarScale> = new Map();

/** The first row that is visible below the head, and its place. */
interface Reading {
  row: Element;
  top: number;
}

const TableView = withRef(function AnswerTable<Row>(
  {
    caption,
    columns: givenColumns,
    rows,
    rowKey,
    current,
    onCurrentChange,
    locale = 'en',
    controls = true,
    className,
    onCopy,
    ...rest
  }: AnswerTableProps<Row>,
  ref: ForwardedRef<HTMLTableElement>,
): ReactElement {
  const table = useRef<HTMLTableElement>(null);
  const joined = useJoinedRef(table, ref);
  const text = useAnswerWords();
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const inProse = useInProse();
  const id = useId();

  // A stream gives new arrays with the same heads after each part.
  const heads = givenColumns.every((column) => typeof column === 'string')
    ? JSON.stringify(givenColumns)
    : givenColumns;
  const cells = rowKey === undefined ? widest(rows, givenColumns.length) : 0;
  const columns = useMemo(
    () =>
      rowKey === undefined
        ? // The union gives these columns.
          textColumns(givenColumns as readonly AnswerHead[], cells)
        : // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the same
          fieldColumns(givenColumns as readonly AnswerColumn<Row>[]),
    // oxlint-disable-next-line react/exhaustive-deps -- `heads` has the content, and a key is always there or never
    [heads, cells],
  );
  // `ProseTable` finds the same columns in its cells.
  const numbers = useMemo(
    () =>
      new Set(
        columns
          .filter(({ align, value }, index) => index > 0 && !align && areNumbers(textsOf(rows, value)))
          .map(({ key }) => key),
      ),
    [columns, rows],
  );
  const lanes = useMemo(() => lanesOf(columns, rows, locale), [columns, rows, locale]);
  const bars = useMemo(() => {
    const shown = columns.filter((column) => column.show === 'bar');
    if (shown.length === 0) return noBars;
    return new Map(
      shown.map(({ key }): [string, BarScale] => {
        const { sorted, reader } = lanes(key);
        return [key, { extent: extentOf(sorted), read: reader.read }];
      }),
    );
  }, [columns, lanes]);

  const [state, setState] = useState(untouched);
  const menu = useMenu();
  const [menuOpen, setMenuOpen] = useState(false);
  /** A screen reader says the changes only of a table that somebody used. */
  const [used, setUsed] = useState(false);
  const [copied, setCopied] = useState('');
  /** The column whose button is the stop for the Tab key. */
  const [stop, setStop] = useState<string>();
  // A field in the panel stays fast while the rows follow.
  const settled = useDeferredValue(state);
  const view = useMemo(
    () => viewOf(rows.length, lanes, settled, locale),
    [rows.length, lanes, settled, locale],
  );

  const idOf = (index: number): Key => {
    if (rowKey === undefined) return index;
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the union gives these rows
    const row = rows[index] as Row;
    return typeof rowKey === 'function' ? rowKey(row) : String(row[rowKey]);
  };

  // The box with many rows
  const more = useRef<() => void>(null);
  const reading = useRef<Reading>(undefined);
  const width = useRef(0);
  useTableBox(table, () => {
    const element = table.current;
    const box = element?.parentElement;
    if (!element || !box) return;
    if (width.current !== box.clientWidth) freeWidths(element);
    width.current = box.clientWidth;
    reading.current = box.scrollTop > 0 ? firstVisible(element, box) : undefined;
    more.current?.();
  });

  const shownState = useRef(settled);
  useStartEffect(() => {
    const element = table.current;
    const box = element?.parentElement;
    if (!element || !box) return;
    const old = shownState.current;
    shownState.current = settled;
    const place = reading.current;
    const { sort, filters, group, page } = settled;
    if (old.sort !== sort || old.filters !== filters || old.group !== group || old.page !== page) {
      box.scrollTop = 0;
    } else if (place?.row.isConnected) {
      // New rows can stand before the ones that a person reads.
      box.scrollTop += topIn(place.row, box) - place.top;
    }
    more.current?.();
  }, [view, settled]);

  // The current row can come from outside, for example from a chart. Then the box shows it.
  const wanted = useRef<Key | null>(null);
  const known = useRef<Key | null>(null);
  useStartEffect(() => {
    const now = current ?? null;
    if (now !== known.current) wanted.current = now;
    known.current = now;
    if (wanted.current === null) return;
    const index = rows.findIndex((_, place) => idOf(place) === wanted.current);
    const at = view.all.indexOf(index);
    const closed = at < 0 ? view.groups.find((group) => group.rows.includes(index)) : undefined;
    const page = Math.floor(at / pageSize) + 1;
    if (closed) setState((old) => unfold(old, closed.key));
    else if (at >= 0 && view.pages > 1 && page !== view.page)
      setState((old) => (old.page === page ? old : { ...old, page }));
    else {
      wanted.current = null;
      if (at >= 0) reveal(table.current?.querySelector('tr[aria-current]'));
    }
  });
  const press = useEvent((key: Key) => {
    const next = key === current ? null : key;
    known.current = next;
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `idOf` gives the key of this form
    (onCurrentChange as ((key: Key | null) => void) | undefined)?.(next);
  });

  const change = (next: Partial<ViewState>): void => {
    setUsed(true);
    setCopied('');
    // A new order or a new filter starts at the first page.
    setState((old) => ({ ...old, page: 1, ...next }));
  };
  const openMenu = (open: boolean): void => {
    if (open && table.current) keepWidths(table.current);
    setUsed(true);
    setCopied('');
    setMenuOpen(open);
  };
  const names = columns.map((column) => column.name);
  const stopNow = (columns.find((column) => column.key === stop) ?? columns[0])?.key;
  const copyAll = async (form: 'markdown' | 'sheet'): Promise<void> => {
    // The menu gave the focus back to the button in the head.
    const button = document.activeElement;
    if (!(button instanceof HTMLElement)) return;
    const lines = [
      names,
      ...view.found.map((row) => columns.map((column) => textOf(column.value(rows[row])))),
    ];
    const done = await copyText(form === 'markdown' ? toMarkdown(lines) : toSheet(lines), button);
    setCopied(done ? text.copied : text.copyFailed);
  };

  const { found, groups, lines, pages, filtered } = view;
  const paged = pages > 1;
  const total = number.format(rows.length);
  const places = paged && settled.group === undefined ? (view.page - 1) * pageSize + 2 : undefined;

  const rowOf = (index: number, line: number): ReactElement => {
    const key = idOf(index);
    return (
      <AnswerRow
        key={key}
        id={key}
        row={rows[index]}
        columns={columns}
        bars={bars}
        text={text}
        place={places === undefined ? undefined : places + line}
        current={key === current}
        onCurrent={onCurrentChange ? press : undefined}
      />
    );
  };

  const headOf = ({ key, rows: members }: Group): ReactElement => {
    const open = !settled.folded.has(key);
    return (
      <tr key="head">
        <th colSpan={columns.length} scope="rowgroup">
          <button
            type="button"
            className="nd-answer-group nd"
            aria-expanded={open}
            onClick={() => {
              setState((old) =>
                open ? { ...old, folded: new Set([...old.folded, key]) } : unfold(old, key),
              );
            }}
          >
            <ChevronRightIcon />
            <span className="nd-answer-group-name nd">{key || text.noValue}</span>
            <span className="nd-answer-group-count nd">{number.format(members.length)}</span>
          </button>
        </th>
      </tr>
    );
  };

  const bodies: ReactElement[] = [];
  if (settled.group === undefined) {
    bodies.push(
      <tbody key="rows">
        {lines.map((line, index) => (typeof line === 'number' ? rowOf(line, index) : null))}
      </tbody>,
    );
  } else {
    let head: Group | undefined;
    let members: ReactElement[] = [];
    const close = (): void => {
      if (head)
        bodies.push(
          <tbody key={`group ${head.key}`}>
            {headOf(head)}
            {members}
          </tbody>,
        );
      members = [];
    };
    for (const line of lines)
      if (typeof line === 'number') members.push(rowOf(line, 0));
      else {
        close();
        head = line;
      }
    close();
  }

  const status = [
    text.rows(number.format(found.length), total),
    ...columns
      .filter((column) => column.key === settled.sort?.key)
      .map((column) => text.sorted(`${column.name}, ${text[settled.sort?.direction ?? 'ascending']}`)),
    ...columns.filter((column) => column.key === settled.group).map((column) => text.grouped(column.name)),
    paged ? text.pageOf(number.format(view.page), number.format(pages)) : '',
    copied,
  ];

  const content = (
    <div className={cx('nd-answer', className)}>
      <div className="nd-prose-card nd">
        {/* Not a `caption`: also a hidden one moves the first row by half a pixel in Chromium. It is in the card, which has a
            place of its own. Without one around it, a hidden text can make the page longer. */}
        <span id={`${id}name`} className="nd-hidden nd">
          {caption}
        </span>
        <div className="nd-prose-table nd" data-many={lines.length > 12 ? '' : undefined}>
          <table
            {...rest}
            ref={joined}
            aria-labelledby={`${id}name`}
            aria-rowcount={places === undefined ? undefined : found.length + 1}
            onCopy={(event) => {
              onCopy?.(event);
              if (!event.defaultPrevented && copyCells(event.currentTarget, names, event.clipboardData))
                event.preventDefault();
            }}
          >
            <thead>
              <tr>
                {columns.map((column, index) => {
                  const { key, align } = column;
                  const name = column.name || number.format(index + 1);
                  const active = {
                    sort: settled.sort?.key === key ? settled.sort.direction : undefined,
                    filter: filtered.has(key),
                    group: settled.group === key,
                  };
                  const mark = controls ? (
                    <span className="nd-answer-spot nd">
                      <HeadButton
                        label={text.columnOptions(name)}
                        active={active}
                        button={menu.button(key)}
                        stop={key === stopNow}
                        onFocus={() => {
                          setStop(key);
                        }}
                      />
                    </span>
                  ) : null;
                  // Numbers stand at the end, and the button is on the other side of the words.
                  const before = align === 'end' || numbers.has(key);
                  return (
                    <th
                      key={key}
                      scope="col"
                      // Without a name, a screen reader would say the button with each cell.
                      aria-label={name}
                      aria-sort={active.sort}
                      data-align={align}
                      data-before={before ? '' : undefined}
                    >
                      {before ? mark : null}
                      {column.head}
                      {before ? null : mark}
                    </th>
                  );
                })}
              </tr>
            </thead>
            {bodies}
            {found.length === 0 && rows.length > 0 ? (
              <tbody>
                <tr>
                  <td colSpan={columns.length} className="nd-answer-none nd">
                    {text.noMatch}
                  </td>
                </tr>
              </tbody>
            ) : null}
          </table>
        </div>
        {lines.length > 12 ? (
          <MoreBar
            table={table}
            update={more}
            action={(atEnd) => (atEnd ? text.goToStart : text.goToEnd)}
            label={(count) =>
              count === 0
                ? text.rows(number.format(lines.length), number.format(lines.length))
                : paged
                  ? text.moreOnPage(number.format(count))
                  : text.moreRows(number.format(count), number.format(found.length))
            }
          />
        ) : null}
        {/* A table with pages has it from the start, because a screen reader says only a change of its text. */}
        {used || paged ? (
          <output className="nd-hidden nd">{used ? status.filter(Boolean).join('. ') : null}</output>
        ) : null}
      </div>
      {filtered.size > 0 || paged ? (
        <div className="nd-answer-foot nd">
          {filtered.size > 0 ? (
            <>
              <span className="nd-answer-count nd">{text.rows(number.format(found.length), total)}</span>
              <Button
                size="tiny"
                variant="quiet"
                onClick={() => {
                  // This button goes away, and the focus must not.
                  table.current
                    ?.querySelector<HTMLElement>('.nd-answer-mark')
                    ?.focus({ preventScroll: true });
                  change({ filters: untouched.filters });
                }}
              >
                {text.clearFilters}
              </Button>
            </>
          ) : null}
          {paged ? (
            <nav className="nd-answer-pages nd" aria-label={text.pages}>
              <span className="nd-answer-count nd">
                {places === undefined
                  ? text.pageOf(number.format(view.page), number.format(pages))
                  : text.range(
                      number.format(places - 1),
                      number.format(Math.min(places + pageSize - 2, found.length)),
                      number.format(found.length),
                    )}
              </span>
              <IconButton
                size="tiny"
                label={text.previousPage}
                disabled={view.page === 1}
                className="nd-answer-back nd"
                onClick={() => {
                  change({ page: view.page - 1 });
                }}
              >
                <ChevronRightIcon />
              </IconButton>
              <IconButton
                size="tiny"
                label={text.nextPage}
                disabled={view.page === pages}
                className="nd-answer-next nd"
                onClick={() => {
                  change({ page: view.page + 1 });
                }}
              >
                <ChevronRightIcon />
              </IconButton>
            </nav>
          ) : null}
        </div>
      ) : null}
      <SharedMenu menu={menu} open={menuOpen} onOpenChange={openMenu} className="nd-answer-menu nd">
        {(key) => (
          <HeadMenu
            column={key}
            lane={lanes(key)}
            state={state}
            groups={groups.map((group) => group.key)}
            text={text}
            locale={locale}
            onChange={change}
            onClose={() => {
              setMenuOpen(false);
            }}
            onCopy={(form) => void copyAll(form)}
          />
        )}
      </SharedMenu>
    </div>
  );
  // The design of the cells comes from the text around them.
  return inProse ? content : <Prose>{content}</Prose>;
});

/**
 * A table in the text of an answer. At rest, it is the same as `ProseTable`, and it can sort, filter and group its rows.
 * It has one signature for both forms of the rows, because `lazy` of React reads only one.
 */
export const AnswerTable: <Row = never>(props: AnswerTableProps<Row>) => ReactElement | null = TableView;

function* textsOf(rows: readonly unknown[], value: (row: unknown) => CellValue): Generator<string> {
  for (const row of rows) yield String(value(row) ?? '');
}

function widest(rows: readonly unknown[], least: number): number {
  let count = least;
  for (const row of rows) if (Array.isArray(row)) count = Math.max(count, row.length);
  return count;
}

/** The same state if the group is open already, because the rows can follow later. */
function unfold(state: ViewState, key: string): ViewState {
  if (!state.folded.has(key)) return state;
  return { ...state, folded: new Set([...state.folded].filter((other) => other !== key)) };
}

function topIn(row: Element, box: Element): number {
  return row.getBoundingClientRect().top - box.getBoundingClientRect().top;
}

function headHeight(table: HTMLTableElement): number {
  return table.tHead?.getBoundingClientRect().height ?? 0;
}

function firstVisible(table: HTMLTableElement, box: Element): Reading | undefined {
  const top = headHeight(table);
  for (const row of table.querySelectorAll('tr[data-row]')) {
    const place = topIn(row, box);
    if (place >= top - 1) return { row, top: place };
  }
  return undefined;
}

/** Scrolls the box, and never the page. */
function reveal(row: Element | null | undefined): void {
  const table = row?.closest('table');
  const box = table?.parentElement;
  if (!row || !table || !box) return;
  const top = topIn(row, box) - headHeight(table);
  const end = topIn(row, box) + row.getBoundingClientRect().height - box.clientHeight;
  if (top < 0) box.scrollTop += top;
  else if (end > 0 && box.scrollHeight > box.clientHeight) box.scrollTop += end;
}
