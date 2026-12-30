import { ArrowDownIcon, ArrowUpIcon } from '@nodaic/ui';
import { useImperativeHandle, useState, type Ref, type ReactElement, type RefObject } from 'react';

/** How many rows are below the visible part of the box. The rows have an order, so a few looks are enough. */
function countBelow(table: HTMLTableElement | null): number {
  const box = table?.parentElement;
  if (!box || box.scrollHeight - box.clientHeight - box.scrollTop <= 1) return 0;
  const rows = table.querySelectorAll('tr[data-row]');
  const limit = box.getBoundingClientRect().bottom + 1;
  let low = 0;
  let high = rows.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if ((rows[middle]?.getBoundingClientRect().bottom ?? 0) > limit) high = middle;
    else low = middle + 1;
  }
  return rows.length - low;
}

/**
 * The bar below a box with many rows. It is always there, so that nothing moves: at the last row, it goes back to the
 * first one. Only this part changes while the box scrolls.
 */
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
  action: (atEnd: boolean) => string;
}): ReactElement {
  const [below, setBelow] = useState(1);
  useImperativeHandle(
    update,
    () => () => {
      setBelow(countBelow(table.current));
    },
    [table],
  );
  const atEnd = below === 0;
  return (
    <button
      type="button"
      className="nd-answer-more nd"
      title={action(atEnd)}
      onClick={() => {
        const box = table.current?.parentElement;
        box?.scrollTo({ top: atEnd ? 0 : box.scrollHeight });
      }}
    >
      {label(below)}
      <span className="nd-hidden nd">. {action(atEnd)}</span>
      {atEnd ? <ArrowUpIcon /> : <ArrowDownIcon />}
    </button>
  );
}
