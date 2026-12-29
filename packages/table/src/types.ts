import type { Column } from '@nodaic/ui';
import type { ReactNode } from 'react';

/** What the table sorts, searches and exports. Write a date as an ISO string. */
export type CellValue = string | number | boolean | null | undefined;

export interface DataColumn<Row> extends Column<Row> {
  /** The plain value of the cell. Without it, the column has no sort, search, filter or export. */
  value?: (row: Row) => CellValue;
  /** The header as plain text. It is necessary only if `header` is not a string. */
  name?: string;
  /** A column with a `value` can sort. With `total`, set this for a column that the server can sort. */
  sortable?: boolean;
  /**
   * `text` finds a part of the value. `choice` shows a checkbox for each value, so use it for a few
   * values. An empty text is the same as no value. `number` and `date` have a first and a last value.
   */
  filter?: 'text' | 'choice' | 'number' | 'date';
  /** The values of a `choice` filter. Without them, the table reads the values from its rows. */
  options?: readonly FilterOption[];
  /** The width at the start, in `rem`. Without it, the content sets the width. */
  width?: number;
  /** The user can show the column again. */
  hidden?: boolean;
}

export interface FilterOption {
  value: CellValue;
  label: string;
}

export interface SortedColumn {
  key: string;
  direction: 'ascending' | 'descending';
}

/** A part of a text, the permitted values, or the first and the last value. */
export type FilterValue =
  | string
  | readonly CellValue[]
  | { readonly from?: string | number | undefined; readonly to?: string | number | undefined };

export interface ColumnFilter {
  key: string;
  value: FilterValue;
}

export interface RowAction {
  label: string;
  onSelect: () => void;
  /** With an icon, the action is a button in the row. Without, it is in the menu of the row. */
  icon?: ReactNode;
  /** The action causes a loss. */
  danger?: boolean;
  disabled?: boolean;
}

/** The name of a column for a screen reader, a menu and a file. */
export function nameOf<Row>({ name, header, key }: DataColumn<Row>): string {
  return name ?? (typeof header === 'string' ? header : key);
}
