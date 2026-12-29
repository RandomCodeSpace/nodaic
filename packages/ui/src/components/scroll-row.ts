import { useEffect, type RefObject } from 'react';
import { useLayoutEffect } from './use-layout-effect.ts';

/** Scrolls the row, and not the page, until the part is visible and free of the soft edge. */
export function reveal(row: HTMLElement, part: Element | undefined | null): void {
  if (!part) return;
  const room = row.getBoundingClientRect();
  const box = part.getBoundingClientRect();
  const edge = Math.min(40, Math.max(0, (room.width - box.width) / 2));
  const left = box.left - room.left - edge;
  const right = box.right - room.right + edge;
  if (left < 0) row.scrollLeft += left;
  else if (right > 0) row.scrollLeft += right;
}

/** Says at which side of the row there is more. */
export function markMore(box: HTMLElement, row: HTMLElement): void {
  const room = row.getBoundingClientRect();
  const first = row.firstElementChild?.getBoundingClientRect();
  const last = row.lastElementChild?.getBoundingClientRect();
  const inside = first !== undefined && last !== undefined;
  box.toggleAttribute('data-more-left', inside && Math.min(first.left, last.left) < room.left - 1);
  box.toggleAttribute('data-more-right', inside && Math.max(first.right, last.right) > room.right + 1);
}

/** Keeps the chosen part of a row visible, and its edges marked. Without `active`, it does nothing. */
export function useScrollRow(row: RefObject<HTMLElement | null>, active: boolean, chosen: string): void {
  useLayoutEffect(() => {
    if (active && row.current) reveal(row.current, row.current.querySelector(chosen));
  });
  useEffect(() => {
    const element = row.current;
    if (!active || !element) return undefined;
    const update = (): void => markMore(element, element);
    const sizes = new ResizeObserver(() => {
      reveal(element, element.querySelector(chosen));
      update();
    });
    sizes.observe(element);
    for (const part of element.children) sizes.observe(part);
    element.addEventListener('scroll', update, { passive: true });
    return () => {
      sizes.disconnect();
      element.removeEventListener('scroll', update);
    };
  }, [row, active, chosen]);
}
