import type { Column } from '@nodaic/ui';
import type { ReactNode } from 'react';

/** What the table sorts, searches and exports. Write a date as an ISO string. */
export type CellValue = string | number | boolean | null | undefined;

type ReadValue<Row, Value> = (row: Row) => Value | null | undefined;

/** A header that is not plain text needs a name. Use a number for a number filter and ISO text for a date. */
export type DataColumn<Row> = Column<Row> &
  ({ header: string; name?: string } | { name: string }) &
  (
    | { filter?: never; value?: ReadValue<Row, CellValue>; options?: never }
    | { filter: 'text' | 'date'; value?: ReadValue<Row, string>; options?: never }
    | { filter: 'number'; value?: ReadValue<Row, number>; options?: never }
    | {
        filter: 'choice';
        value?: ReadValue<Row, CellValue>;
        /** Without a list, the table reads the choices from its rows. */
        options?: readonly FilterOption[];
      }
  ) &
  (
    | { show?: never }
    | {
        /** A quiet bar below each number: its share of the largest one in `rows`. */
        show: 'bar';
        value: ReadValue<Row, number>;
      }
  ) & {
    /** A column with a value can sort. With total, set this for a column that the server can sort. */
    sortable?: boolean;
    /** The width at the start, in `rem`. Without it, the content sets the width. */
    width?: number;
    /** The user can show the column again. */
    hidden?: boolean;
  };

export interface FilterOption {
  value: CellValue;
  label: string;
}

export interface SortedColumn<Key extends string = string> {
  key: Key;
  direction: 'ascending' | 'descending';
}

interface Bounds<Value> {
  readonly from?: Value;
  readonly to?: Value;
}

// The two bounds come from a date input. A cell can also include a time.
type Digit = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
type FilterDay = `${number}-${0 | 1}${Digit}-${0 | 1 | 2 | 3}${Digit}`;

interface FilterValues {
  text: string;
  choice: readonly CellValue[];
  number: Bounds<number>;
  date: Bounds<FilterDay>;
}

export type FilterValue = string | readonly CellValue[] | Bounds<number> | Bounds<FilterDay>;

export interface ColumnFilter<Key extends string = string, Value extends FilterValue = FilterValue> {
  key: Key;
  value: Value;
}

/** Distribute over the columns so each key keeps its own filter type. */
export type FilterFor<C> = C extends {
  key: infer Key extends string;
  filter: infer Kind extends keyof FilterValues;
}
  ? ColumnFilter<Key, Kind extends 'choice' ? Choices<C> : FilterValues[Kind]>
  : never;

type Choices<C> = C extends { options: readonly (infer Option extends FilterOption)[] }
  ? readonly Option['value'][]
  : C extends { value: (...args: never[]) => infer Value extends CellValue }
    ? readonly (Value | null)[]
    : readonly CellValue[];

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
export function nameOf<Row>({ name, header, key }: Pick<DataColumn<Row>, 'header' | 'name' | 'key'>): string {
  return name ?? (typeof header === 'string' ? header : key);
}
