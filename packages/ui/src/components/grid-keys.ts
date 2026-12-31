import type { KeyboardEvent } from 'react';
import { isRtl } from './direction.ts';

/**
 * The arrow keys in a group of choices that stands in columns: left and right to the next one, up and down in the same
 * column. A radio button is chosen with it, as in the browser, and a checkbox only gets the focus.
 */
export function moveInColumns(event: KeyboardEvent<HTMLElement>): void {
  const { key, target, currentTarget } = event;
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const inputs = [...currentTarget.querySelectorAll('input')];
  const at = inputs.findIndex((input) => input === target);
  if (at < 0 || !/^Arrow(?:Up|Down|Left|Right)$/.test(key)) return;
  // The browser goes to the next radio button also with up and down, and it scrolls the page.
  event.preventDefault();
  const tops = inputs.map((input) => input.labels?.[0]?.getBoundingClientRect().top ?? 0);
  const inRow = tops.findIndex((top) => top > (tops[0] ?? 0) + 1);
  const columns = inRow < 0 ? inputs.length : inRow;
  const isAcross = key === 'ArrowLeft' || key === 'ArrowRight';
  const step = isAcross
    ? (key === 'ArrowRight') === isRtl(currentTarget)
      ? -1
      : 1
    : key === 'ArrowDown'
      ? columns
      : -columns;
  let next = at + step;
  while (inputs[next]?.disabled) next += step;
  const input = inputs[next];
  if (!input) return;
  input.focus();
  if (input.type === 'radio') input.click();
}
