import type { ReactNode } from 'react';
import type { CellValue } from '../types.ts';
import type { ColumnKind, RowState } from '../values.ts';

export interface AnswerElement {
  /** What the sort, the filter and a copy use. */
  text: string;
  node: Exclude<ReactNode, boolean | null | undefined>;
}

/** The content of a cell. */
export type AnswerText = string | AnswerElement;

interface HeadBase {
  header: AnswerText;
  /** Without it, a column of numbers stands at the end, as in a `ProseTable`, and all others at the start. */
  align?: 'start' | 'center' | 'end';
}

/**
 * What the cell shows more than its text. Without `kind`, the table finds the kind of the column from all its cells. A
 * `bar` is the share of the largest number. A `state` has an icon, and a `path` breaks only after a "/".
 */
type Show =
  | { show?: never; kind?: ColumnKind }
  | { show: 'bar'; kind?: 'number' | 'unit' | 'percent' }
  | { show: 'state'; kind?: 'state' }
  | { show: 'path'; kind?: 'path' };

/** The head of a column for rows of texts, with more than its text. */
export type AnswerHeadOptions = HeadBase & Show;

export type AnswerHead = AnswerText | AnswerHeadOptions;

type Read<Row, Value> = (row: Row) => Value | null | undefined;

/** A column for rows with fields. `value` is for the sort, the filter and a copy, and `cell` is what the cell shows. */
export type AnswerColumn<Row> = HeadBase & {
  /** A unique name of the column. */
  key: string;
} & (
    | { show?: never; kind?: ColumnKind; value: Read<Row, CellValue>; cell?: (row: Row) => ReactNode }
    | {
        show: 'bar';
        kind?: 'number' | 'unit' | 'percent';
        value: Read<Row, number | string>;
        cell?: (row: Row) => ReactNode;
      }
    | { show: 'state'; kind?: 'state'; value: Read<Row, RowState>; cell?: never }
    | { show: 'path'; kind?: 'path'; value: Read<Row, string>; cell?: never }
  );

/** A column as the parts of the table use it, for both forms of the rows. */
export interface Column {
  readonly key: string;
  readonly name: string;
  readonly head: ReactNode;
  readonly align: 'start' | 'center' | 'end' | undefined;
  readonly kind: ColumnKind | undefined;
  readonly show: 'bar' | 'state' | 'path' | undefined;
  /** The value is one of our states and not a text of a person, so it gets its word from the language. */
  readonly named: boolean;
  readonly value: (row: unknown) => CellValue;
  readonly cell: (row: unknown) => ReactNode;
}
