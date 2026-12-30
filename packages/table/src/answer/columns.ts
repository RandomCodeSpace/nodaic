import type { ReactNode } from 'react';
import type { CellValue } from '../types.ts';
import type { AnswerColumn, AnswerHead, AnswerText, Column } from './types.ts';

function plainOf(text: AnswerText | undefined): string {
  return typeof text === 'object' ? text.text : (text ?? '');
}

function nodeOf(text: AnswerText | undefined): ReactNode {
  return typeof text === 'object' ? text.node : text;
}

const sides = ['start', 'center', 'end'] as const;
const shows = ['bar', 'state', 'path'] as const;

/** A value that the types do not permit gives the normal look. */
function lookOf(
  column: Pick<AnswerColumn<unknown>, 'align' | 'kind' | 'show'>,
): Pick<Column, 'align' | 'kind' | 'show'> {
  const { align, kind, show } = column;
  return {
    align: sides.find((side) => side === align),
    kind,
    show: shows.find((one) => one === show),
  };
}

/** A number below zero has the real minus sign, which is as wide as a digit. */
function shown(value: CellValue): CellValue {
  return typeof value === 'number' && value < 0 ? `−${String(-value)}` : value;
}

/** The columns of rows with fields. */
export function fieldColumns<Row>(columns: readonly AnswerColumn<Row>[]): readonly Column[] {
  return columns.map((column) => {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the table gives only its own rows
    const value = (row: unknown): CellValue => column.value(row as Row);
    return {
      ...lookOf(column),
      key: column.key,
      name: plainOf(column.header),
      head: nodeOf(column.header),
      named: column.show === 'state',
      value,
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the same
      cell: (row) => (column.cell ? column.cell(row as Row) : shown(value(row))),
    };
  });
}

/** The columns of rows of texts. A row can have more cells than the head, and then the last heads are empty. */
export function textColumns(columns: readonly AnswerHead[], count: number): readonly Column[] {
  return Array.from({ length: count }, (_, index): Column => {
    const head = columns[index] ?? '';
    const options = typeof head === 'object' && 'header' in head ? head : { header: head };
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the table gives only its own rows
    const at = (row: unknown): AnswerText | undefined => (row as readonly AnswerText[])[index];
    return {
      ...lookOf(options),
      key: String(index),
      name: plainOf(options.header),
      head: nodeOf(options.header),
      named: false,
      value: (row) => plainOf(at(row)),
      cell: (row) => nodeOf(at(row)),
    };
  });
}

/** Two rows of texts with the same content are new arrays after each part of a stream. */
export function sameRow(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  return a.every((cell, index) => cell === b[index]);
}
