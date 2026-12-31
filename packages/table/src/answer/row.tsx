import { memo, type ReactElement, type ReactNode } from 'react';
import { CurrentButton, isBlank, PathCell, stateLooks } from '../cell-parts.tsx';
import type { CellValue } from '../types.ts';
import { levelOf, stateOf, type Extent, type RowState, type SortValue } from '../values.ts';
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

function contentOf(
  column: Column,
  { row, text }: RowProps,
  value: CellValue,
  state: RowState | undefined,
  isLevel: boolean,
): ReactNode {
  const plain = textOf(value);
  if (column.show === 'path' && plain !== '') return <PathCell path={plain} />;
  // The word says a level, and the color only helps.
  if (!state || isLevel) return column.cell(row);
  // The icon replaces a sign in the text.
  const word = column.named ? '' : plain.replace(/^[^\p{L}]+/u, '');
  const [, Icon] = stateLooks[state];
  return (
    <>
      <Icon />
      {word || text[words[state]]}
    </>
  );
}

/**
 * The bar of a cell is a background, so it needs no element. The content policy blocks a style in the HTML of a server, so a
 * script sets its place.
 */
function drawBar(cell: HTMLElement | null, bar: BarScale | undefined, value: CellValue): void {
  if (!cell || !bar) return;
  const share = bar.read(value);
  const { from, to } = bar.extent;
  const size = to - from;
  const isBar = typeof share === 'number' && Number.isFinite(share) && size > 0;
  cell.toggleAttribute('data-nd-share', isBar);
  if (!isBar) return;
  const part = (one: number): string => `${String(Math.round(((one - from) / size) * 1000) / 10)}%`;
  cell.toggleAttribute('data-nd-below', share < 0);
  cell.style.setProperty('--nd-share-from', part(Math.min(0, share)));
  cell.style.setProperty('--nd-share-to', part(Math.max(0, share)));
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
        const own = column.show === 'state' ? stateOf(textOf(value)) : undefined;
        const state = own ?? (column.show === 'state' ? levelOf(textOf(value)) : undefined);
        const content = contentOf(column, props, value, state, own === undefined);
        const bar = props.bars.get(column.key);
        // An empty cell cannot name its row.
        const names = index === 0 && textOf(value) !== '';
        const Cell = names ? 'th' : 'td';
        const button = index === 0 && onCurrent;
        return (
          <Cell
            key={column.key}
            scope={names ? 'row' : undefined}
            data-align={column.align}
            data-nd-state={state ? '' : undefined}
            data-tone={state && stateLooks[state][0]}
            {...(bar && { ref: (cell: HTMLElement | null) => drawBar(cell, bar, value) })}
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
