import { Checkbox, ChevronRightIcon, IconButton } from '@nodaic/ui';
import { memo, useRef, type ReactElement, type ReactNode } from 'react';
import { MoreIcon } from './icons.tsx';
import type { Place } from './long-body.tsx';
import type { OpenMenu } from './row-menu.tsx';
import { Bar, CurrentButton, isBlank } from './cell-parts.tsx';
import { isEmpty, type Extent } from './values.ts';
import type { TableWords } from './words.tsx';
import { nameOf, type DataColumn, type RowAction } from './types.ts';

/** What is the same for all rows. */
export interface RowParts<Row> {
  columns: readonly DataColumn<Row>[];
  selectable: boolean;
  openable: boolean;
  detail: ((row: Row) => ReactNode) | undefined;
  /** The keys of the columns that have no room because of their words. */
  folded: ReadonlySet<string>;
  /** The button that opens a row is visible only below this width. */
  fold: DataColumn<Row>['from'];
  /** The keys of the columns that are not visible now, for each reason. An open row shows them. */
  away: ReadonlySet<string>;
  actions: ((row: Row) => readonly RowAction[]) | undefined;
  text: TableWords;
  /** The smallest and the largest number of the columns with bars. */
  bars: ReadonlyMap<string, Extent>;
  /** Without it, the first cell is no button. */
  onCurrent: ((key: string) => void) | undefined;
  onSelect: (key: string, on: boolean) => void;
  onOpen: (key: string) => void;
  onMenu: (menu: OpenMenu) => void;
}

interface PlaceProps {
  /** Only in a long list: the number of the line, and what reads its height. */
  index?: number | undefined;
  measure?: Place['measure'] | undefined;
}

interface DataRowProps<Row> extends PlaceProps {
  parts: RowParts<Row>;
  row: Row;
  id: string;
  /** The number of the row in the complete table. The head is row 1. */
  number: number;
  current: boolean;
  selected: boolean;
  open: boolean;
}

function DataRowView<Row>(props: DataRowProps<Row>): ReactElement {
  const { parts, row, id, number, current, selected, open, index: line, measure } = props;
  const { columns, selectable, openable, folded, fold, away, actions, text } = parts;
  const [first] = columns;
  // An empty first cell cannot name its row, so the next text does it.
  const named = first?.value === undefined || !isEmpty(first.value(row));
  const name = String(
    (named ? first : columns.find((one) => !isEmpty(one.value?.(row))))?.value?.(row) ?? id,
  );
  const contentOf = (column: DataColumn<Row>): ReactNode => {
    // Only in one place: a form must not send a control two times, and an id is unique.
    if (open && away.has(column.key)) return null;
    if (column === first && parts.onCurrent) {
      const content = column.cell(row);
      return (
        <CurrentButton
          current={current}
          name={named && !isBlank(content) ? undefined : name}
          onPress={() => parts.onCurrent?.(id)}
        >
          {content}
        </CurrentButton>
      );
    }
    const extent = parts.bars.get(column.key);
    const value = extent && column.value?.(row);
    if (!extent || typeof value !== 'number') return column.cell(row);
    return (
      <>
        {column.cell(row)}
        <Bar value={value} extent={extent} />
      </>
    );
  };
  return (
    <tr
      ref={measure}
      data-index={line}
      aria-rowindex={number}
      aria-current={current || undefined}
      data-key={id}
      data-selected={selected || undefined}
      data-open={open || undefined}
    >
      {selectable ? (
        <td className="nd-data-control nd">
          <Checkbox
            aria-label={text.selectRow(name)}
            checked={selected}
            onCheckedChange={(on) => {
              parts.onSelect(id, on);
            }}
          />
        </td>
      ) : null}
      {openable ? (
        <td className="nd-data-control nd" data-fold={fold}>
          <IconButton
            label={text.openRow(name)}
            aria-expanded={open}
            className="nd-data-open nd"
            onClick={() => {
              parts.onOpen(id);
            }}
          >
            <ChevronRightIcon />
          </IconButton>
        </td>
      ) : null}
      {columns.map((column, index) => {
        const Cell = index === 0 ? 'th' : 'td';
        return (
          <Cell
            key={column.key}
            scope={index === 0 ? 'row' : undefined}
            data-numeric={column.numeric || undefined}
            data-from={column.from}
            data-folded={folded.has(column.key) || undefined}
            data-bar={parts.bars.has(column.key) ? '' : undefined}
            data-nd-press={index === 0 && parts.onCurrent ? '' : undefined}
          >
            {contentOf(column)}
          </Cell>
        );
      })}
      {actions ? (
        <td className="nd-data-actions nd">
          <Actions row={id} actions={actions(row)} label={text.rowActions(name)} onMenu={parts.onMenu} />
        </td>
      ) : null}
    </tr>
  );
}

// `memo` has no type for a generic component.
// oxlint-disable-next-line typescript/no-unsafe-type-assertion
export const DataRow = memo(DataRowView) as typeof DataRowView;

interface ActionsProps {
  row: string;
  actions: readonly RowAction[];
  label: string;
  onMenu: (menu: OpenMenu) => void;
}

/** Buttons for the actions with an icon, and a menu for the others. A narrow table has only the menu. */
function Actions({ row, actions, label, onMenu }: ActionsProps): ReactElement {
  const quick = useRef<HTMLDivElement>(null);
  const others = actions.filter((action) => !action.icon);
  if (actions.length === 0) return <></>;
  return (
    <div className="nd-data-buttons nd">
      <div ref={quick} className="nd-data-quick nd">
        {actions.map((action) =>
          action.icon ? (
            <IconButton
              key={action.label}
              label={action.label}
              disabled={action.disabled ?? false}
              variant={action.danger ? 'danger' : 'quiet'}
              onClick={action.onSelect}
            >
              {action.icon}
            </IconButton>
          ) : null,
        )}
      </div>
      <IconButton
        label={label}
        aria-haspopup="menu"
        className={others.length === 0 ? 'nd-data-only-menu nd' : ''}
        onClick={(event) => {
          const narrow = quick.current?.getClientRects().length === 0;
          onMenu({
            label,
            button: event.currentTarget,
            row,
            others: !narrow,
            keyboard: event.detail === 0,
          });
        }}
      >
        <MoreIcon />
      </IconButton>
    </div>
  );
}

interface DetailRowProps<Row> extends PlaceProps {
  parts: RowParts<Row>;
  row: Row;
  span: number;
}

/** What an open row shows: the columns that have no room, and then the details of the application. */
export function DetailRow<Row>({ parts, row, span, index, measure }: DetailRowProps<Row>): ReactElement {
  const hidden = parts.columns.filter((column) => parts.away.has(column.key));
  return (
    <tr ref={measure} data-index={index} className="nd-data-detail nd">
      <td colSpan={span}>
        <div className="nd-data-more nd-flow nd">
          {hidden.length > 0 ? (
            <dl>
              {hidden.map((column) => (
                <div key={column.key}>
                  <dt>{nameOf(column)}</dt>
                  <dd data-key={column.key}>{column.cell(row)}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {parts.detail?.(row)}
        </div>
      </td>
    </tr>
  );
}

/** Empty lines in the place of the rows that load. */
export function Bones({ columns }: { columns: number }): ReactElement {
  return (
    <>
      {[62, 48, 74, 55, 68].map((width) => (
        <tr key={width} aria-hidden="true" className="nd-data-bone nd">
          {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- a screen reader does not see it */}
          <td colSpan={columns}>
            <svg width="100%" height="10" focusable="false">
              <rect width={`${String(width)}%`} height="10" rx="5" />
            </svg>
          </td>
        </tr>
      ))}
    </>
  );
}
