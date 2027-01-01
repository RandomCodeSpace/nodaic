import { ArrowDownIcon, ArrowUpIcon } from '@nodaic/ui';
import { useId, useRef, type ReactElement } from 'react';
import { isRtl } from '@nodaic/ui/internal';
import { headButton, moveInHeads } from './head-keys.ts';
import type { TableWords } from './words.tsx';
import { nameOf, type DataColumn, type SortedColumn } from './types.ts';

interface ColumnHeadProps<Row> {
  column: DataColumn<Row>;
  sort: readonly SortedColumn[];
  sortable: boolean;
  /** The column has no room, so it is in the row that opens. */
  folded: boolean;
  onSort: (sort: readonly SortedColumn[]) => void;
  /** Without it, the width cannot change. */
  onResize: ((key: string, change: number) => void) | undefined;
  /** Its button is the one stop of all heads for the Tab key. The handle beside it is then a stop too. */
  stop: boolean;
  onStop: () => void;
  text: TableWords;
  locale: string;
}

/** The head of a column. A press sorts, and a press with Shift adds the column to the sort. */
export function ColumnHead<Row>(props: ColumnHeadProps<Row>): ReactElement {
  const { column, sort, sortable, folded, onSort, onResize, stop, onStop, text, locale } = props;
  const id = useId();
  const shift = useRef(false);
  const { key, numeric, from } = column;
  const place = sort.findIndex((other) => other.key === key);
  const direction = sort[place]?.direction;
  const press = (add: boolean): void => {
    const next: SortedColumn | undefined =
      direction === 'descending' ? undefined : { key, direction: direction ? 'descending' : 'ascending' };
    if (!add) {
      // From a sort with more columns, a press goes back to this column only.
      onSort(next ? [next] : []);
      return;
    }
    const others = place < 0 ? [...sort, next] : sort.map((other) => (other.key === key ? next : other));
    onSort(others.filter((other) => other !== undefined));
  };
  return (
    <th
      scope="col"
      aria-label={column.name}
      aria-labelledby={column.name ? undefined : id}
      // Screen readers expect the state on one column. The others say it in the status below the table.
      aria-sort={sortable ? (place === 0 ? direction : 'none') : undefined}
      data-numeric={numeric || undefined}
      data-from={from}
      data-folded={folded || undefined}
      data-sortable={sortable || undefined}
    >
      {sortable ? (
        <button
          type="button"
          className="nd-data-sort nd"
          aria-label={column.name}
          {...headButton}
          tabIndex={stop ? 0 : -1}
          onFocus={onStop}
          onKeyDown={(event) => {
            shift.current = event.shiftKey;
            moveInHeads(event);
          }}
          onClick={(event) => {
            // Firefox does not tell about Shift when the press comes from the keyboard.
            press(event.shiftKey || (event.detail === 0 && shift.current));
          }}
        >
          <span id={id} className="nd-data-name nd">
            {column.header}
          </span>
          {direction ? (
            <span className="nd-data-direction nd" aria-hidden="true">
              {direction === 'ascending' ? <ArrowUpIcon /> : <ArrowDownIcon />}
              {sort.length > 1 ? new Intl.NumberFormat(locale).format(place + 1) : null}
            </span>
          ) : null}
        </button>
      ) : (
        <span id={id} className="nd-data-name nd">
          {column.header}
        </span>
      )}
      {onResize ? (
        <Handle label={text.resize(nameOf(column))} name={key} stop={stop || !sortable} onResize={onResize} />
      ) : null}
    </th>
  );
}

interface HandleProps {
  label: string;
  name: string;
  /** The Tab key goes to it. */
  stop: boolean;
  onResize: (key: string, change: number) => void;
}

function Handle({ label, name, stop, onResize }: HandleProps): ReactElement {
  const last = useRef<number | null>(null);
  /** A move to the end makes the column wider, also from right to left. */
  const resize = (element: Element, change: number): void => {
    onResize(name, isRtl(element) ? -change : change);
  };
  return (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- with a value it is a control, and `hr` is not
      role="separator"
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={stop ? 0 : -1}
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={0}
      aria-valuemin={0}
      aria-valuemax={10_000}
      className="nd-data-handle nd"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        last.current = event.clientX;
      }}
      onPointerMove={(event) => {
        if (last.current === null) return;
        resize(event.currentTarget, event.clientX - last.current);
        last.current = event.clientX;
      }}
      onLostPointerCapture={() => {
        last.current = null;
      }}
      onKeyDown={(event) => {
        const step = { ArrowLeft: -16, ArrowRight: 16 }[event.key];
        if (step === undefined) return;
        event.preventDefault();
        resize(event.currentTarget, step);
      }}
    />
  );
}
