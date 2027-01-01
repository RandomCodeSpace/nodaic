import type { KeyboardEvent, ReactNode } from 'react';
import { isRtl } from './direction.ts';

/**
 * How wide the columns of choices are: `''` for short names, up to 19 letters. The longest name says it, because the CSS cannot
 * ask how wide it is and also make as many columns as there is room for. `letters` is this number from the application. Its
 * steps are finer: `13` and `15` are the width in `rem`.
 */
export function columnsOf(
  options: readonly { label: ReactNode }[],
  letters?: number,
): '' | '13' | '15' | 'wide' | 'widest' {
  const longest = letters ?? longestOf(options);
  if (letters !== undefined && longest >= 20 && longest < 29) return longest < 25 ? '13' : '15';
  return longest < 20 ? '' : longest < 33 ? 'wide' : 'widest';
}

/** The letters of the longest name that is a text. An element has none. */
export const longestOf = (options: readonly { label: ReactNode }[]): number =>
  Math.max(...options.map(({ label }) => (typeof label === 'string' ? label.length : 0)));

/**
 * The arrow keys in a group of choices that stands in columns: left and right to the next one, up and down in the same
 * column, and around at the ends. Radio buttons in one row have no column, so up and down go to the one before and after. A radio button is chosen with it, as in the browser, and a checkbox only gets the focus.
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
  const isBack = isAcross ? (key === 'ArrowRight') === isRtl(currentTarget) : key === 'ArrowUp';
  const isLine = isAcross || (columns === inputs.length && inputs[at]?.type === 'radio');
  // From the last one it goes to the first one, as in a group of the browser.
  const around = [...inputs.slice(at + 1), ...inputs.slice(0, at)].filter(
    (input) => !input.disabled && (isLine || (inputs.indexOf(input) - at) % columns === 0),
  );
  const input = around.at(isBack ? -1 : 0);
  if (!input) return;
  input.focus();
  if (input.type === 'radio') input.click();
}
