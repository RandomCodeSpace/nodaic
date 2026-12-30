import {
  columnFilteringFeature,
  createFilteredRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import { useMemo } from 'react';
import type { CellValue, ColumnFilter, DataColumn, FilterValue, SortedColumn } from './types.ts';
import { comparer, fold, isEmpty, readColumn, type SortValue } from './values.ts';

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
});

/** One row of the application with its key. */
export interface ModelRow<Row> {
  readonly id: string;
  readonly original: Row;
}

interface SortRow<Row> extends ModelRow<Row> {
  /** What a value of a column means for the sort: a number, also with a unit, or a text. All rows share it. */
  readonly meaning: (column: string, value: CellValue) => SortValue;
}

interface Reader {
  original: Pick<SortRow<unknown>, 'meaning'>;
  getValue: (id: string) => unknown;
}

function read(row: Reader, id: string): CellValue {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `accessorFn` below gives this type
  return row.getValue(id) as CellValue;
}

interface ModelOptions<Row> {
  columns: readonly DataColumn<Row>[];
  rows: readonly Row[];
  rowKey: (keyof Row & string) | ((row: Row) => string);
  locale: string;
  search: string;
  filters: readonly ColumnFilter[];
  sort: readonly SortedColumn[];
}

/** The rows that pass the search and the filters, in the order of the sort. */
export function useRows<Row>({
  columns,
  rows,
  rowKey,
  locale,
  search,
  filters,
  sort,
}: ModelOptions<Row>): readonly ModelRow<Row>[] {
  const definitions = useMemo(() => {
    const compare = comparer(locale);
    const order = (first: Reader, second: Reader, id: string): number => {
      const { meaning } = first.original;
      return compare(meaning(id, read(first, id)) ?? '', meaning(id, read(second, id)) ?? '');
    };
    return columns
      .filter((column) => column.value)
      .map((column) => ({
        id: column.key,
        // A row without a value is last in each direction. TanStack does this only for `undefined`.
        accessorFn: ({ original }: SortRow<Row>) => present(column.value?.(original)),
        sortFn: order,
        sortUndefined: 'last' as const,
        filterFn: (row: Reader, id: string, value: FilterValue) => passes(read(row, id), value),
      }));
  }, [columns, locale]);
  const field = typeof rowKey === 'string' ? rowKey : undefined;
  const data = useMemo(
    () => {
      // oxlint-disable-next-line react/memo-dependencies -- see below
      const meaning = meaningOf(columns, rows, locale);
      return rows.map((original, index): SortRow<Row> => ({
        id: typeof rowKey === 'function' ? rowKey(original) : String(original[rowKey] ?? index),
        original,
        meaning,
      }));
    },
    // A new function in each render must not make new rows. The key of a row never changes. But TanStack
    // keeps the values and the order of a row, so new columns or a new locale need new rows.
    // oxlint-disable-next-line react/exhaustive-deps
    [rows, definitions, field],
  );
  const searched = fold(search.trim());
  const table = useTable({
    features,
    columns: definitions,
    data,
    getRowId: (row) => row.id,
    globalFilterFn: (row, id, part: string) => {
      const value = read(row, id);
      return (
        typeof value !== 'boolean' &&
        value !== undefined &&
        value !== null &&
        fold(String(value)).includes(part)
      );
    },
    getColumnCanGlobalFilter: () => true,
    state: useMemo(
      () => ({
        globalFilter: searched,
        columnFilters: filters.map(({ key, value }) => ({ id: key, value })),
        sorting: sort.map(({ key, direction }) => ({ id: key, desc: direction === 'descending' })),
      }),
      [searched, filters, sort],
    ),
  });
  const found = table.getRowModel().rows;
  return useMemo(() => found.map((row) => row.original), [found]);
}

/** Reads a complete column at its first use, because one text can make a column of numbers a column of texts. */
function meaningOf<Row>(
  columns: readonly DataColumn<Row>[],
  rows: readonly Row[],
  locale: string,
): SortRow<Row>['meaning'] {
  const readers = new Map<string, (value: CellValue) => SortValue>();
  return (key, value) => {
    let reader = readers.get(key);
    if (!reader) {
      const column = columns.find((one) => one.key === key);
      reader = readColumn(
        rows.map((row) => column?.value?.(row)),
        locale,
      ).read;
      readers.set(key, reader);
    }
    return reader(value);
  };
}

function passes(value: CellValue, filter: FilterValue): boolean {
  if (typeof filter === 'string') return fold(String(value ?? '')).includes(fold(filter.trim()));
  if (isList(filter)) return filter.some((item) => present(item) === value);
  if (value === null || value === undefined) return false;
  const { from, to } = filter;
  // The last day of a filter includes the times of that day.
  const end = typeof value === 'string' && typeof to === 'string' ? value.slice(0, to.length) : value;
  return (from === undefined || value >= from) && (to === undefined || end <= to);
}

/** An empty text and a sign for it, such as "—", are the same as no value, for the sort, the filters and their choices. */
export function present(value: CellValue): Exclude<CellValue, null> {
  return isEmpty(value) ? undefined : value;
}

export function isList(filter: FilterValue): filter is readonly CellValue[] {
  return Array.isArray(filter);
}
