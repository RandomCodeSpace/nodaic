import { memo, type ReactElement, type ReactNode } from 'react';
import { Bar, CurrentButton, isBlank, PathCell, StateCell } from '../cell-parts.tsx';
import type { CellValue } from '../types.ts';
import { stateOf, type Extent, type RowState, type SortValue } from '../values.ts';
import { sameRow } from './columns.ts';
import { textOf } from './core.ts';
import type { Column } from './types.ts';
import type { AnswerWords } from './words.ts';

/** The numbers of a column with bars. */
export interface BarScale {
  readonly extent: Extent;
  readonly read: (value: CellValue) => SortValue;
}

const words = {
  passed: 'statePassed',
  failed: 'stateFailed',
  warning: 'stateWarning',
  skipped: 'stateSkipped',
} as const satisfies Record<RowState, keyof AnswerWords>;

interface RowProps {
  row: unknown;
  id: string | number;
  columns: readonly Column[];
  bars: ReadonlyMap<string, BarScale>;
  text: AnswerWords;
  /** The number of the row in all pages. The head is row 1. */
  place: number | undefined;
  current: boolean;
  /** Without it, the first cell is no button. */
  onCurrent: ((id: string | number) => void) | undefined;
}

function contentOf(column: Column, { row, bars, text }: RowProps, value: CellValue): ReactNode {
  const plain = textOf(value);
  if (column.show === 'path' && plain !== '') return <PathCell path={plain} />;
  const state = column.show === 'state' ? stateOf(plain) : undefined;
  if (state) {
    // The icon replaces a sign in the text.
    const word = column.named ? '' : plain.replace(/^[^\p{L}]+/u, '');
    return <StateCell state={state}>{word || text[words[state]]}</StateCell>;
  }
  const bar = bars.get(column.key);
  const share = bar?.read(value);
  if (!bar || typeof share !== 'number') return column.cell(row);
  return (
    <>
      {column.cell(row)}
      <Bar value={share} extent={bar.extent} />
    </>
  );
}

/** The name of a row whose first cell is empty: its next text, or its place. */
function nameOf({ row, id, columns, text }: RowProps): string {
  const other = columns.map((column) => textOf(column.value(row))).find((value) => value !== '');
  return other ?? text.rowOf(String(typeof id === 'number' ? id + 1 : id));
}

function RowView(props: RowProps): ReactElement {
  const { row, id, columns, place, current, onCurrent } = props;
  return (
    <tr data-row="" aria-rowindex={place} aria-current={current || undefined}>
      {columns.map((column, index) => {
        const value = column.value(row);
        const content = contentOf(column, props, value);
        // An empty cell cannot name its row.
        const names = index === 0 && textOf(value) !== '';
        const Cell = names ? 'th' : 'td';
        const button = index === 0 && onCurrent;
        return (
          <Cell
            key={column.key}
            scope={names ? 'row' : undefined}
            data-align={column.align}
            data-bar={column.show === 'bar' ? '' : undefined}
            data-nd-press={button && isBlank(content) ? '' : undefined}
          >
            {button ? (
              <CurrentButton
                current={current}
                name={names ? undefined : nameOf(props)}
                onPress={() => {
                  button(id);
                }}
              >
                {content}
              </CurrentButton>
            ) : (
              content
            )}
          </Cell>
        );
      })}
    </tr>
  );
}

/** A new part of a stream draws only the rows that changed. */
export const AnswerRow = memo(RowView, ({ row, ...old }, { row: nextRow, ...next }) => {
  const names = [
    'id',
    'columns',
    'bars',
    'text',
    'place',
    'current',
    'onCurrent',
  ] as const satisfies (keyof typeof old)[];
  return names.every((name) => old[name] === next[name]) && sameRow(row, nextRow);
});
