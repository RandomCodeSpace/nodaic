import { memo, type ReactElement } from 'react';
import { Button } from './button.tsx';
import { CheckIcon } from './icons.tsx';
import { late } from './late.ts';
import type { LeftRow } from './rows-gone.ts';
import type { RowItem } from './rows-plan.ts';
import { WideWords } from './rows-wide.tsx';
import { useWords } from './words.tsx';

/** What a row says that leaves the list. */
export interface RowLeave {
  /** What happened to it, for example "Settled". */
  text: string;
  /** Without it, the row has a tick. */
  icon?: ReactElement | undefined;
  /** The person wants it back. */
  onUndo: () => void;
  /** Its place went away, and nobody can take it back any more. It does not run after `onUndo`. */
  onEnd?: (() => void) | undefined;
}

/** Most lists never need it, and no row leaves a list before the first picture. */
export const goneRows = late(() => import('./rows-gone.ts'));

/** If the row is in these rows, or below one of them. */
export const hasRow = (rows: readonly RowItem[], id: string): boolean =>
  rows.some((row) => row.id === id || (row.rows !== undefined && hasRow(row.rows, id)));

/** The place of a row that left the list. */
export const Gone = memo(function Gone({
  row: { id, title, detail, wide: words, leave },
  isChild,
  level,
  stop,
  wide,
}: {
  row: LeftRow;
  isChild: boolean;
  level: number;
  stop: boolean;
  wide: boolean;
}): ReactElement {
  const { undo } = useWords();
  return (
    <li
      className="nd-items-row nd"
      data-child={isChild ? '' : undefined}
      data-level={level || undefined}
      data-gone={detail !== undefined && !isChild ? 'lines' : ''}
      data-wide={wide ? '' : undefined}
    >
      {leave.icon ?? <CheckIcon />}
      <span className="nd-items-name nd" dir="auto">
        {title}
      </span>{' '}
      <span className="nd-items-detail nd" dir="auto">
        {leave.text}
      </span>
      {wide ? <WideWords wide={words} isChild={isChild} /> : null}
      <Button
        size="small"
        data-act="undo"
        data-key={id}
        aria-label={`${undo}: ${title}, ${leave.text}`}
        tabIndex={stop ? 0 : -1}
      >
        {undo}
      </Button>
    </li>
  );
});
