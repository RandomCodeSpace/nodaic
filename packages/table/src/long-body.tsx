import { defaultRangeExtractor, useVirtualizer, type Range } from '@tanstack/react-virtual';
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type RefObject,
} from 'react';
import type { ModelRow } from './model.ts';

/** Where a row is in a long list, and the function that reads its height. */
export interface Place {
  index: number;
  measure: (element: HTMLTableRowElement | null) => void;
}

interface LongBodyProps<Row> {
  rows: readonly ModelRow<Row>[];
  open: ReadonlySet<string>;
  scroller: RefObject<HTMLElement | null>;
  renderRow: (row: ModelRow<Row>, index: number, place: Place) => ReactElement;
  renderDetail: (row: ModelRow<Row>, place: Place) => ReactElement;
}

interface Line {
  /** The place of the row in the list, without the open details. */
  row: number;
  detail: boolean;
}

/** Renders only the rows that are visible, and some before and after them. */
export function LongBody<Row>(props: LongBodyProps<Row>): ReactElement {
  const { rows, open, scroller, renderRow, renderDetail } = props;
  // A row and its details are two lines. Without open rows, a line is a row, and no list is necessary.
  const lines = useMemo(
    () =>
      open.size === 0
        ? null
        : rows.flatMap(({ id }, row): Line[] =>
            open.has(id)
              ? [
                  { row, detail: false },
                  { row, detail: true },
                ]
              : [{ row, detail: false }],
          ),
    [rows, open],
  );
  const [height, setHeight] = useState(34);
  // TanStack reads the keys of all rows again when this function is a new one.
  const keyAt = useCallback(
    (index: number) => {
      const { row, detail } = lineAt(lines, index);
      return `${rows[row]?.id ?? ''}${detail ? ' detail' : ''}`;
    },
    [rows, lines],
  );

  // oxlint-disable-next-line react/incompatible-library -- no memo gets a value from it
  const virtualizer = useVirtualizer<HTMLElement, HTMLTableRowElement>({
    count: lines?.length ?? rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => height,
    getItemKey: keyAt,
    overscan: 8,
    // For the first render, before the height of the box is known.
    initialRect: { width: 0, height: 640 },
    rangeExtractor: useCallback((range: Range) => withFocus(range, scroller.current), [scroller]),
  });

  // The real height depends on the look, the size of the text and the pointer.
  useLayoutEffect(() => {
    const row = scroller.current?.querySelector<HTMLElement>('tr[data-index]:not(.nd-data-detail)');
    if (!row || row.offsetHeight === 0 || Math.abs(row.offsetHeight - height) < 2) return;
    setHeight(row.offsetHeight);
  }, [scroller, height]);
  useLayoutEffect(() => {
    virtualizer.measure();
  }, [virtualizer, height]);

  const parts: ReactElement[] = [];
  let end = 0;
  for (const { index, start, end: next, key } of virtualizer.getVirtualItems()) {
    const line = lineAt(lines, index);
    const row = rows[line.row];
    if (start > end) parts.push(<Gap key={`gap ${String(key)}`} size={start - end} />);
    if (row) {
      const own = { index, measure: virtualizer.measureElement };
      parts.push(line.detail ? renderDetail(row, own) : renderRow(row, line.row, own));
    }
    end = next;
  }
  const rest = virtualizer.getTotalSize() - end;
  if (rest > 0) parts.push(<Gap key="last gap" size={rest} />);
  return <>{parts}</>;
}

function lineAt(lines: readonly Line[] | null, index: number): Line {
  return lines?.[index] ?? { row: index, detail: false };
}

/** Keeps the row that has the focus, so that a scroll does not lose the focus. */
function withFocus(range: Range, scroller: HTMLElement | null): number[] {
  const indexes = defaultRangeExtractor(range);
  const active = scroller?.ownerDocument.activeElement;
  const row = active && scroller?.contains(active) ? active.closest<HTMLElement>('tr[data-index]') : null;
  const index = Number(row?.dataset['index'] ?? -1);
  if (index < 0 || index >= range.count || indexes.includes(index)) return indexes;
  return [...indexes, index].toSorted((a, b) => a - b);
}

/** The room of the rows that are not there. */
function Gap({ size }: { size: number }): ReactElement {
  const cell = useRef<HTMLTableCellElement>(null);
  useLayoutEffect(() => {
    if (cell.current) cell.current.style.height = `${String(size)}px`;
  }, [size]);
  return (
    <tr aria-hidden="true" className="nd-data-gap nd">
      {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- a screen reader does not see it */}
      <td ref={cell} />
    </tr>
  );
}
