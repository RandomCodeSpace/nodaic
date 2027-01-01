import type { KeyboardEvent } from 'react';
import { isRtl } from '@nodaic/ui/internal';

/** The mark of a button that the arrow keys go to. */
export const headButton = { 'data-head': '' } as const;

/**
 * Left, Right, Home and End go from the head of one column to the next one. All heads together are one stop for the Tab
 * key, so a table with many columns is not in the way.
 */
export function moveInHeads(event: KeyboardEvent<HTMLElement>): void {
  const { key, currentTarget } = event;
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return;
  // A column can have no room now.
  const all = [
    ...(currentTarget.closest('thead')?.querySelectorAll<HTMLElement>('button[data-head]') ?? []),
  ].filter((button) => button.getClientRects().length > 0);
  const at = all.indexOf(currentTarget);
  const forward = isRtl(currentTarget) ? 'ArrowLeft' : 'ArrowRight';
  const next =
    key === 'Home' ? all[0] : key === 'End' ? all.at(-1) : all[Math.max(0, at + (key === forward ? 1 : -1))];
  // At the last head, the box must not scroll.
  event.preventDefault();
  next?.focus();
}
