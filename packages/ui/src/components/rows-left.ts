import type { ReactElement } from 'react';
import { late } from './late.ts';
import type { RowItem } from './rows-plan.ts';

/** What a row says that leaves the list. */
export interface RowLeave {
  /** What happened to it, for example "Settled". */
  text: string;
  /** Without it, the row has a tick. */
  icon?: ReactElement | undefined;
  /** The person wants it back. */
  onUndo: () => void;
}

/** Most lists never need it, and no row leaves a list before the first picture. */
export const goneRows = late(() => import('./rows-gone.tsx'));

/** If the row is in these rows, or below one of them. */
export const hasRow = (rows: readonly RowItem[], id: string): boolean =>
  rows.some((row) => row.id === id || (row.rows !== undefined && hasRow(row.rows, id)));
