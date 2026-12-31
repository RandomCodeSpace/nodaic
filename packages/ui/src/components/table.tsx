import type { ReactElement, ReactNode, ForwardedRef } from 'react';
import type { Title } from './closed-types.ts';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';
import { TableFit } from './table-fit.tsx';

export interface Column<Row> {
  /** A unique name of the column. */
  key: string;
  header: ReactNode;
  /** What the column shows for one row. */
  cell: (row: Row) => ReactNode;
  /** Numbers go to the end of the line, with digits of one width. */
  numeric?: boolean;
  /** The cells have a meter. The column gets a third of the table, and in a narrow place the meter has a line of its own. */
  meter?: boolean;
  /** Hides the column when the table is narrower than this. A table never gets a horizontal scroll bar. */
  from?: 's' | 'm' | 'l';
}

export interface TableProps<
  Row,
  Caption extends ReactNode = ReactNode,
  Key extends string = string,
> extends Omit<NativeProps<'table'>, 'children'> {
  /** What the table shows. Set `showCaption` to make it visible. */
  caption: Title<Caption>;
  showCaption?: boolean;
  /** The first column names the row. */
  columns: readonly Column<NoInfer<Row>>[];
  rows: readonly Row[];
  /** A unique key of a row. */
  rowKey: (row: NoInfer<Row>) => Key;
  /** The sum of all rows, as one more row. It is the last line, in strong letters. A cell without a sum shows nothing. */
  sum?: NoInfer<Row>;
  /** The key of the row that the page shows in detail. */
  current?: NoInfer<Key> | undefined;
  /** `small` is for a narrow panel. */
  size?: 'medium' | 'small';
  /** Without a surface of its own, for a table that is a part of the page. */
  plain?: boolean;
  /** What the table says when it has no rows. */
  empty?: ReactNode;
}

/**
 * Records with the same fields. If the columns have no room, each row becomes a group: its name, and below it the name and
 * the value of each column.
 */
export const Table = withRef(function Table<Row, Caption extends ReactNode, Key extends string>(
  {
    caption,
    showCaption = false,
    columns,
    rows,
    rowKey,
    sum,
    current,
    size = 'medium',
    plain = false,
    empty = 'Nothing to show.',
    className,
    ...rest
  }: TableProps<Row, Caption, Key>,
  ref: ForwardedRef<HTMLTableElement>,
): ReactElement {
  // Two columns always have room, because a long word can break.
  const fits = columns.length < 3;
  const hasSum = sum !== undefined && rows.length > 0;
  return (
    <div
      className={cx('nd-table', className)}
      data-size={size === 'small' ? 'small' : undefined}
      data-plain={plain || undefined}
      data-fits={fits || undefined}
    >
      {fits ? null : <TableFit rows={rows.length + (hasSum ? 1 : 0)} columns={columns.length} />}
      <table {...rest} ref={ref}>
        <caption className={showCaption ? undefined : 'nd-hidden nd'}>{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" {...cellData(column)}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const key = rowKey(row);
            return (
              <tr key={key} aria-current={key === current || undefined}>
                {cellsOf(columns, row)}
              </tr>
            );
          })}
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="nd-table-empty nd">
                {empty}
              </td>
            </tr>
          ) : null}
        </tbody>
        {hasSum ? (
          <tbody data-sum="">
            <tr>{cellsOf(columns, sum)}</tr>
          </tbody>
        ) : null}
      </table>
    </div>
  );
});

/** The first cell names the row. */
function cellsOf<Row>(columns: readonly Column<Row>[], row: Row): ReactElement[] {
  return columns.map((column, index) =>
    index === 0 ? (
      <th key={column.key} scope="row" {...cellData(column)}>
        {column.cell(row)}
      </th>
    ) : (
      <td key={column.key} {...cellData(column)}>
        {column.cell(row)}
      </td>
    ),
  );
}

function cellData<Row>({ numeric, meter, from }: Column<Row>): {
  'data-numeric'?: true;
  'data-meter'?: true;
  'data-from'?: string;
} {
  return {
    ...(numeric ? { 'data-numeric': true } : {}),
    ...(meter ? { 'data-meter': true } : {}),
    ...(from ? { 'data-from': from } : {}),
  };
}
