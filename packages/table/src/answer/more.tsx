import { ArrowDownIcon } from '@nodaic/ui';
import { useImperativeHandle, useState, type Ref, type ReactElement, type RefObject } from 'react';

/** The height of the bar. A row below its upper edge is not visible. */
const barHeight = 28;

/** How many rows are below the visible part of the box. The rows have an order, so a few looks are enough. */
function countBelow(table: HTMLTableElement | null): number {
  const box = table?.parentElement;
  if (!box || box.scrollHeight - box.clientHeight - box.scrollTop <= 1) return 0;
  const rows = table.querySelectorAll('tr[data-row]');
  const limit = box.getBoundingClientRect().bottom - barHeight + 1;
  let low = 0;
  let high = rows.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if ((rows[middle]?.getBoundingClientRect().bottom ?? 0) > limit) high = middle;
    else low = middle + 1;
  }
  return rows.length - low;
}

/** The bar at the lower edge of a box with many rows. Only this part changes while the box scrolls. */
export function MoreBar({
  table,
  update,
  label,
  action,
}: {
  table: RefObject<HTMLTableElement | null>;
  /** Gets a function that counts again. */
  update: Ref<() => void>;
  label: (count: number) => string;
  /** What a press does. */
  action: string;
}): ReactElement | null {
  const [below, setBelow] = useState(0);
  useImperativeHandle(
    update,
    () => () => {
      setBelow(countBelow(table.current));
    },
    [table],
  );
  if (below === 0) return null;
  return (
    <button
      type="button"
      className="nd-answer-more nd"
      title={action}
      onClick={() => {
        const box = table.current?.parentElement;
        // The bar goes away at the end, and the focus must not.
        box?.focus({ preventScroll: true });
        box?.scrollTo({ top: box.scrollHeight });
      }}
    >
      {label(below)}
      <span className="nd-hidden nd">. {action}</span>
      <ArrowDownIcon />
    </button>
  );
}
