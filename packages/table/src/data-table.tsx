'use client';

import { Button, Checkbox, Note, Progress, SearchInput, type TableProps } from '@nodaic/ui';
import { cx, useStarted, withRef, useScrollMark } from '@nodaic/ui/internal';
import {
  useDeferredValue,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { ColumnMenu } from './column-menu.tsx';
import { saveCsv, toCsv } from './csv.ts';
import { Filters } from './filters.tsx';
import { ColumnHead } from './head.tsx';
import { LongBody, type Place } from './long-body.tsx';
import { isList, useRows, type ModelRow } from './model.ts';
import { Pages } from './pages.tsx';
import { RowMenu, type OpenMenu } from './row-menu.tsx';
import { Bones, DataRow, DetailRow, type RowParts } from './row.tsx';
import { useTableWords } from './words.tsx';
import {
  nameOf,
  type ColumnFilter,
  type FilterFor,
  type DataColumn,
  type RowAction,
  type SortedColumn,
} from './types.ts';
import { useEvent, useValue } from './use-value.ts';
import { extentOf } from './values.ts';
import { useWidths } from './use-widths.ts';

/** How many rows of a long list are in the HTML of the server. */
const firstRows = 30;
const nothing: readonly never[] = [];
const noneOpen: ReadonlySet<string> = new Set();

function validDay(value: string | number): boolean {
  if (typeof value !== 'string' || value.length !== 10) return false;
  const day = new Date(value);
  return Number.isFinite(day.getTime()) && day.toISOString().startsWith(value);
}

type RowKey<Row> = { [K in keyof Row]: Row[K] extends string | number ? K : never }[keyof Row];
type Keys<C extends readonly { key: string }[]> = NoInfer<C[number]['key']>;
type FiltersOf<C extends readonly { key: string }[]> = NoInfer<
  readonly (string extends C[number]['key'] ? ColumnFilter : FilterFor<C[number]>)[]
>;

export type DataTableProps<
  Row,
  Columns extends readonly DataColumn<Row>[] = readonly DataColumn<Row>[],
> = Omit<TableProps<Row>, 'columns' | 'rowKey' | 'caption'> & {
  /** The name for a screen reader. Set showCaption to show it above the table too. */
  caption: Exclude<ReactNode, boolean | null | undefined>;
  /** A column with a unique string or number, or a function that gives the key of the row. */
  rowKey: (Keys<Columns> & RowKey<NoInfer<Row>>) | ((row: NoInfer<Row>) => string);
  /** The first column names the row. Keep the same array between renders, and the same `rows` too. */
  columns: Columns;

  /**
   * Makes the first cell of each row a button that gives the key of its row. A press on the `current` row gives
   * `null`. Then `cell` of the first column must not have a link or a button.
   */
  onCurrentChange?: (key: string | null) => void;

  /**
   * The number of rows on the server that pass the search and the filters. Set it if `rows` is only one
   * page from a server. The table then shows the rows as they are, and only reports each change of the
   * search, the filters, the sort and the page.
   */
  total?: number;

  /** Shows a search for all columns that have a `value`. */
  searchable?: boolean;
  search?: string;
  defaultSearch?: string;
  onSearchChange?: (search: string) => void;
  filters?: FiltersOf<Columns>;
  defaultFilters?: FiltersOf<Columns>;
  onFiltersChange?: (filters: FiltersOf<Columns>) => void;
  /** The first column is the most important one. The user adds a column with Shift. */
  sort?: readonly SortedColumn<Keys<Columns>>[];
  defaultSort?: readonly SortedColumn<Keys<Columns>>[];
  onSortChange?: (sort: readonly SortedColumn<Keys<Columns>>[]) => void;

  selectable?: boolean;
  /** The keys of the selected rows. */
  selected?: readonly string[];
  defaultSelected?: readonly string[];
  onSelectedChange?: (keys: readonly string[]) => void;

  /** The user can change the widths of the columns. */
  resizable?: boolean;
  /** The user can hide columns. The first column always stays. */
  hideable?: boolean;
  /** The keys of the columns to hide. The first column stays visible. */
  hiddenColumns?: readonly Keys<Columns>[];
  defaultHiddenColumns?: readonly Keys<Columns>[];
  onHiddenColumnsChange?: (keys: readonly Keys<Columns>[]) => void;

  /** More about a row. The row opens to show it, and also the columns that have no room. */
  detail?: (row: Row) => ReactNode;
  /** What the user can do with a row. Use at most two actions with an icon. */
  actions?: (row: Row) => readonly RowAction[];

  /** Shows pages. Without a page size, the table is one long list that scrolls. */
  pageSize?: number;
  defaultPageSize?: number;
  onPageSizeChange?: (size: number) => void;
  /** The sizes that the user can select. */
  pageSizes?: readonly number[];
  /** Page numbers start at one. A new search, filter or sort goes back to the first page. */
  page?: number;
  defaultPage?: number;
  onPageChange?: (page: number) => void;

  /** Shows that rows load. Keep the old `rows` until the new ones are there, so that nothing jumps. */
  loading?: boolean;
  /** What went wrong when the rows were loaded. */
  error?: ReactNode;
  onRetry?: () => void;

  /**
   * The name of the CSV file. It shows the export button. The file has all rows that pass the filters. With
   * `total`, the table does not have all rows, so use `onExport`.
   */
  exportName?: string;
  /** Shows the export button, and makes the file itself. It gets the columns that the user sees. */
  onExport?: (columns: readonly DataColumn<Row>[]) => void;
  /** More controls above the table. */
  tools?: ReactNode;
  /** For the numbers and the order of the texts. */
  locale?: string;
} & ({ search?: never } | { defaultSearch?: never }) &
  ({ sort?: never } | { defaultSort?: never }) &
  ({ filters?: never } | { defaultFilters?: never }) &
  ({ selected?: never } | { defaultSelected?: never }) &
  ({ hiddenColumns?: never } | { defaultHiddenColumns?: never }) &
  ({ pageSize?: never } | { defaultPageSize?: never }) &
  ({ page?: never } | { defaultPage?: never });

/** A table for many rows: sort, filters, selection, details, pages and export. For a few rows, use `Table`. */
const TableView = withRef(function DataTable<Row>(
  {
    caption,
    showCaption = false,
    columns,
    rows,
    rowKey,
    current,
    onCurrentChange,
    empty,
    total,
    searchable = false,
    search: givenSearch,
    defaultSearch = '',
    onSearchChange,
    filters: givenFilters,
    defaultFilters = nothing,
    onFiltersChange,
    sort: givenSort,
    defaultSort = nothing,
    onSortChange,
    selectable = false,
    selected: givenSelected,
    defaultSelected = nothing,
    onSelectedChange,
    resizable = true,
    hideable = true,
    hiddenColumns,
    defaultHiddenColumns,
    onHiddenColumnsChange,
    detail,
    actions,
    pageSize,
    defaultPageSize,
    onPageSizeChange,
    pageSizes,
    page: givenPage,
    defaultPage = 1,
    onPageChange,
    loading = false,
    error,
    onRetry,
    exportName,
    onExport,
    tools,
    locale = 'en',
    className,
    ...rest
  }: DataTableProps<Row>,
  ref: ForwardedRef<HTMLTableElement>,
): ReactElement {
  useScrollMark();
  const id = useId();
  const table = useRef<HTMLTableElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  useImperativeHandle<HTMLTableElement | null, HTMLTableElement | null>(ref, () => table.current);
  const started = useStarted();
  const text = useTableWords();
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);

  const [search, setSearch] = useValue(givenSearch, defaultSearch, onSearchChange);
  const [applied, setFilters] = useValue(givenFilters, defaultFilters, onFiltersChange);
  const filters = useMemo(
    () =>
      applied.filter(({ key, value }) => {
        const kind = columns.find((column) => column.key === key)?.filter;
        if (kind === 'choice') return Array.isArray(value);
        if (kind === 'text') return typeof value === 'string';
        if ((kind !== 'number' && kind !== 'date') || !value || typeof value !== 'object' || isList(value))
          return false;
        return [value.from, value.to].every(
          (end) => end === undefined || (kind === 'number' ? Number.isFinite(end) : validDay(end)),
        );
      }),
    [applied, columns],
  );
  const [order, setSort] = useValue(givenSort, defaultSort, onSortChange);
  const sort = useMemo(
    () =>
      order.filter(
        ({ key, direction }) =>
          (direction === 'ascending' || direction === 'descending') &&
          columns.some((column) => column.key === key),
      ),
    [order, columns],
  );
  const [selected, setSelected] = useValue(givenSelected, defaultSelected, onSelectedChange);
  const [initialHidden] = useState(
    () => defaultHiddenColumns ?? columns.filter((column) => column.hidden).map((column) => column.key),
  );
  const [hiddenKeys, setHidden] = useValue(hiddenColumns, initialHidden, onHiddenColumnsChange);
  const hidden = useMemo(
    () => hiddenKeys.filter((key) => columns.some((column, index) => index > 0 && column.key === key)),
    [hiddenKeys, columns],
  );
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const [page, setPage] = useValue(givenPage, defaultPage, onPageChange);
  const [requestedSize, setSize] = useValue(pageSize, defaultPageSize ?? 25, onPageSizeChange);
  const size = Number.isSafeInteger(requestedSize) && requestedSize > 0 ? requestedSize : 25;
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  /** The column whose button is the stop for the Tab key. */
  const [stop, setStop] = useState<string>();

  const server = total !== undefined;
  // The field stays fast while the table with many rows follows.
  const needle = useDeferredValue(search);
  const found = useRows({
    columns,
    rows,
    rowKey,
    locale,
    // The server did this work.
    ...(server ? { search: '', filters: nothing, sort: nothing } : { search: needle, filters, sort }),
  });
  const count = total ?? found.length;
  const paged = server || pageSize !== undefined || defaultPageSize !== undefined;
  const pageCount = paged ? Math.max(1, Math.ceil(count / size)) : 1;
  const pageNow = Number.isSafeInteger(page) ? Math.max(1, Math.min(page, pageCount)) : 1;
  const start = paged ? (pageNow - 1) * size : 0;
  const pageRows = useMemo(
    () => (paged && !server ? found.slice(start, start + size) : found),
    [paged, server, found, start, size],
  );
  // The last page can go away, for example when the user deletes its rows. Then ask for the new last page.
  const lost = server && !loading && count > 0 && page > pageCount;
  useEffect(() => {
    if (lost) setPage(pageCount);
  }, [lost, pageCount, setPage]);

  const shown = useMemo(
    () => columns.filter((column, index) => index === 0 || !hidden.includes(column.key)),
    [columns, hidden],
  );
  const selectedKeys = useMemo(() => new Set(selected), [selected]);
  const foundSelected = useMemo(
    () => (selectedKeys.size === 0 ? 0 : found.filter((row) => selectedKeys.has(row.id)).length),
    [found, selectedKeys],
  );

  const { visible, folded, away, resize } = useWidths(
    table,
    `${shown.map((column) => column.key).join(' ')} ${String(rows.length > 0)} ${String(selectable)}`,
    pageRows,
  );
  // Without details, the row opens only when a column has no room.
  const firstFold = (['l', 'm', 's'] as const).find((from) => shown.some((column) => column.from === from));
  const fold = detail || folded.size > 0 ? undefined : firstFold;
  const openable = detail !== undefined || firstFold !== undefined || folded.size > 0;
  const openRows = detail || away.size > 0 ? open : noneOpen;
  const span = shown.length + Number(selectable) + Number(openable) + Number(actions !== undefined);

  const canSort = (column: DataColumn<Row>): boolean =>
    column.value || server ? (column.sortable ?? column.value !== undefined) : false;
  // The one stop for the Tab key must be in a column that is visible now.
  const stops = shown.filter((column) => canSort(column) && !away.has(column.key));
  const stopNow = (stops.find((column) => column.key === stop) ?? stops[0])?.key;

  const restart = (): void => {
    if (page !== 1) setPage(1);
    scroller.current?.scrollTo({ top: 0 });
  };
  const onSelect = useEvent((key: string, on: boolean) => {
    setSelected(on ? [...selected, key] : selected.filter((other) => other !== key));
  });
  const onOpen = useEvent((key: string) => {
    const next = new Set(open);
    if (!next.delete(key)) next.add(key);
    setOpen(next);
  });
  const onCurrent = useEvent((key: string) => onCurrentChange?.(key === current ? null : key));
  const canPress = onCurrentChange !== undefined;
  const bars = useMemo(
    () =>
      new Map(
        columns
          .filter((column) => column.show === 'bar')
          .map((column) => [column.key, extentOf(rows.map((row) => column.value?.(row)))]),
      ),
    [columns, rows],
  );
  const onMenu = useEvent((next: OpenMenu) => {
    setMenu(next);
    setMenuOpen(true);
  });
  // The same object for all rows, so that a scroll renders only the new rows.
  const parts = useMemo<RowParts<Row>>(
    () => ({
      columns: shown,
      selectable,
      openable,
      detail,
      folded,
      fold,
      away,
      actions,
      text,
      bars,
      onCurrent: canPress ? onCurrent : undefined,
      onSelect,
      onOpen,
      onMenu,
    }),
    [
      shown,
      selectable,
      openable,
      detail,
      folded,
      fold,
      away,
      actions,
      text,
      bars,
      canPress,
      onCurrent,
      onSelect,
      onOpen,
      onMenu,
    ],
  );

  const renderRow = (row: ModelRow<Row>, index: number, place?: Place): ReactElement => (
    <DataRow
      key={row.id}
      index={place?.index}
      measure={place?.measure}
      parts={parts}
      row={row.original}
      id={row.id}
      number={start + index + 2}
      current={row.id === current}
      selected={selectedKeys.has(row.id)}
      open={openRows.has(row.id)}
    />
  );
  const renderDetail = (row: ModelRow<Row>, place?: Place): ReactElement => (
    <DetailRow
      key={`${row.id} detail`}
      index={place?.index}
      measure={place?.measure}
      parts={parts}
      row={row.original}
      span={Math.min(span, visible)}
    />
  );

  // The row can change or go away while its menu is open.
  const menuRow = menuOpen ? pageRows.find((row) => row.id === menu?.row) : undefined;
  const menuActions = menuRow && actions ? actions(menuRow.original) : nothing;
  const inMenu = menu?.others ? menuActions.filter((action) => !action.icon) : menuActions;
  if (menuOpen && inMenu.length === 0) setMenuOpen(false);

  const failed = Boolean(error) && rows.length === 0;
  const noRows = pageRows.length === 0;
  const all = number.format(total ?? rows.length);
  const selectText = server ? text.selectPage : text.selectAll;
  // The table can find the choices only if it has all rows.
  const filterColumns = columns.filter(
    ({ filter, value, options }) =>
      filter &&
      ['text', 'choice', 'number', 'date'].includes(filter) &&
      (server ? filter !== 'choice' || options : value),
  );
  const range = text.range(
    number.format(Math.min(start + 1, count)),
    number.format(Math.min(start + size, count)),
    number.format(count),
  );
  const narrowed = search.trim() !== '' || filters.length > 0;
  const sortText = sort
    .map(({ key, direction }) => {
      const column = columns.find((other) => other.key === key);
      return `${column ? nameOf(column) : key}, ${text[direction]}`;
    })
    .join('; ');

  return (
    <div className={cx('nd-data-table', className)}>
      <div className="nd-data-tools nd">
        <div id={`${id}caption`} className={showCaption ? 'nd-data-caption nd' : 'nd-hidden nd'}>
          {caption}
        </div>
        {searchable ? (
          <SearchInput
            label={text.search}
            placeholder={text.search}
            className="nd-data-search nd"
            value={search}
            onChange={(event) => {
              setSearch(event.currentTarget.value);
              restart();
            }}
          />
        ) : null}
        {filterColumns.length > 0 ? (
          <Filters
            columns={filterColumns}
            rows={rows}
            countable={!server}
            filters={filters}
            onChange={(next) => {
              setFilters(next);
              restart();
            }}
            text={text}
            locale={locale}
          />
        ) : null}
        {hideable && columns.length > 1 ? (
          <ColumnMenu columns={columns} hidden={hidden} onChange={setHidden} text={text} />
        ) : null}
        {onExport || (exportName !== undefined && !server) ? (
          <Button
            disabled={count === 0}
            onClick={() => {
              if (onExport) onExport(shown);
              else {
                const data = found.map((row) => row.original);
                saveCsv(toCsv(shown, data), exportName ?? '');
              }
            }}
          >
            {text.exportRows}
          </Button>
        ) : null}
        {tools}
      </div>
      {error ? (
        <Note tone="danger" role="alert">
          <div className="nd-data-error-line nd">
            <div>{error}</div>
            {onRetry ? <Button onClick={onRetry}>{text.retry}</Button> : null}
          </div>
        </Note>
      ) : null}
      <div className="nd-data-box nd" hidden={failed}>
        {loading ? <Progress label={text.loading} className="nd-data-progress nd" /> : null}
        <div
          ref={scroller}
          className="nd-table nd"
          data-long={!paged || undefined}
          {...(paged ? {} : { role: 'region', 'aria-labelledby': `${id}caption`, tabIndex: 0 })}
        >
          {/* `useWidths` reads the width here. */}
          <div aria-hidden="true" />
          <table
            aria-labelledby={`${id}caption`}
            {...rest}
            ref={table}
            data-details={detail ? true : undefined}
            aria-busy={loading || undefined}
            aria-rowcount={count + 1}
          >
            <colgroup>
              {selectable ? <col className="nd-data-control nd" /> : null}
              {openable ? <col className="nd-data-control nd" data-opens data-fold={fold} /> : null}
              {shown.map((column) => (
                <col
                  key={column.key}
                  data-key={column.key}
                  data-width={column.width}
                  data-from={column.from}
                  data-folded={folded.has(column.key) || undefined}
                />
              ))}
              {actions ? <col /> : null}
            </colgroup>
            <thead>
              <tr aria-rowindex={1}>
                {selectable ? (
                  <th scope="col" className="nd-data-control nd">
                    <Checkbox
                      aria-label={selectText}
                      title={selectText}
                      disabled={found.length === 0}
                      checked={foundSelected > 0 && foundSelected === found.length}
                      mixed={foundSelected > 0 && foundSelected < found.length}
                      onCheckedChange={() => {
                        const keys = new Set(found.map((row) => row.id));
                        const others = selected.filter((key) => !keys.has(key));
                        setSelected(foundSelected === found.length ? others : [...others, ...keys]);
                      }}
                    />
                  </th>
                ) : null}
                {openable ? (
                  <th scope="col" className="nd-data-control nd" data-fold={fold}>
                    <span className="nd-hidden nd">{text.details}</span>
                  </th>
                ) : null}
                {shown.map((column, index) => (
                  <ColumnHead
                    key={column.key}
                    column={column}
                    sort={sort}
                    sortable={canSort(column)}
                    stop={column.key === stopNow}
                    onStop={() => {
                      setStop(column.key);
                    }}
                    folded={folded.has(column.key)}
                    onSort={(next) => {
                      setSort(next);
                      restart();
                    }}
                    onResize={
                      resizable &&
                      shown.slice(index + 1).some((next) => !away.has(next.key) && !folded.has(next.key))
                        ? resize
                        : undefined
                    }
                    text={text}
                    locale={locale}
                  />
                ))}
                {actions ? (
                  <th scope="col" className="nd-data-actions nd">
                    <span className="nd-hidden nd">{text.actions}</span>
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {started && !paged ? (
                <LongBody
                  rows={found}
                  open={openRows}
                  scroller={scroller}
                  renderRow={renderRow}
                  renderDetail={renderDetail}
                />
              ) : (
                pageRows
                  .slice(0, paged ? undefined : firstRows)
                  .flatMap((row, index) =>
                    openRows.has(row.id)
                      ? [renderRow(row, index), renderDetail(row)]
                      : [renderRow(row, index)],
                  )
              )}
              {noRows && loading ? <Bones columns={Math.min(span, visible)} /> : null}
              {noRows && !loading ? (
                <tr>
                  <td colSpan={Math.min(span, visible)} className="nd-table-empty nd">
                    {(server ? narrowed : rows.length > 0) ? text.noMatch : (empty ?? text.empty)}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
      <div className="nd-data-foot nd" hidden={failed}>
        <output>
          {loading && rows.length === 0 ? text.loading : text.rows(number.format(count), all)}
          {selected.length > 0 ? (
            <span className="nd-data-selected nd">
              <span className="nd-hidden nd">. </span>
              {text.selected(number.format(selected.length))}
            </span>
          ) : null}
          {sortText ? <span className="nd-hidden nd">. {text.sorted(sortText)}</span> : null}
          {/* A screen reader says the new page. */}
          {pageCount > 1 ? <span className="nd-hidden nd">. {range}</span> : null}
        </output>
        {narrowed ? (
          <Button
            size="small"
            variant="quiet"
            onClick={() => {
              setSearch('');
              setFilters([]);
              restart();
            }}
          >
            {text.clearFilters}
          </Button>
        ) : null}
        {selected.length > 0 ? (
          <Button
            size="small"
            variant="quiet"
            onClick={() => {
              setSelected([]);
            }}
          >
            {text.clearSelection}
          </Button>
        ) : null}
        {paged ? (
          <Pages
            caption={`${id}caption`}
            page={pageNow}
            pageCount={pageCount}
            size={size}
            sizes={pageSizes}
            range={range}
            onPage={setPage}
            onSize={(next) => {
              setSize(next);
              setPage(Math.floor(start / next) + 1);
            }}
            text={text}
            format={number}
          />
        ) : null}
      </div>
      {actions ? (
        <RowMenu
          menu={menu}
          actions={inMenu}
          open={menuOpen}
          onClose={() => {
            setMenuOpen(false);
          }}
        />
      ) : null}
    </div>
  );
});

// The table reports only keys from its columns. Keep their literal types in the callbacks.
// oxlint-disable-next-line typescript/no-unsafe-type-assertion
export const DataTable = TableView as <Row, const Columns extends readonly DataColumn<NoInfer<Row>>[]>(
  props: DataTableProps<Row, Columns>,
) => ReactElement | null;
