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

interface Reader {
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
    const { compare } = new Intl.Collator(locale, { numeric: true });
    const order = (first: Reader, second: Reader, id: string): number => {
      const a = read(first, id);
      const b = read(second, id);
      return typeof a === 'string' || typeof b === 'string'
        ? compare(String(a), String(b))
        : Number(a) - Number(b);
    };
    return columns
      .filter((column) => column.value)
      .map((column) => ({
        id: column.key,
        // A row without a value is last in each direction. TanStack does this only for `undefined`.
        accessorFn: ({ original }: ModelRow<Row>) => present(column.value?.(original)),
        sortFn: order,
        sortUndefined: 'last' as const,
        filterFn: (row: Reader, id: string, value: FilterValue) => passes(read(row, id), value),
      }));
  }, [columns, locale]);
  const field = typeof rowKey === 'string' ? rowKey : undefined;
  const data = useMemo(
    () =>
      rows.map((original, index): ModelRow<Row> => ({
        // oxlint-disable-next-line react/memo-dependencies -- see below
        id: typeof rowKey === 'function' ? rowKey(original) : String(original[rowKey] ?? index),
        original,
      })),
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

/** Makes "Café" and "cafe" equal. */
function fold(text: string): string {
  const lower = text.toLowerCase();
  // Most values have only simple letters, and then the slow part is not necessary.
  // oxlint-disable-next-line no-control-regex -- the range is ASCII
  return /^[\u0000-\u007F]*$/.test(lower) ? lower : lower.normalize('NFD').replaceAll(/\p{M}/gu, '');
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

/** An empty text is the same as no value, for the sort, the filters and their choices. */
export function present(value: CellValue): Exclude<CellValue, null> {
  return value === null || value === '' ? undefined : value;
}

export function isList(filter: FilterValue): filter is readonly CellValue[] {
  return Array.isArray(filter);
}
