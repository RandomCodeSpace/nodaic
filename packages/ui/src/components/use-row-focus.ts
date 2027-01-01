import { useEffect, useRef, type RefObject } from 'react';
import { useLayoutEffect } from './use-layout-effect.ts';

/**
 * The row with the focus goes away, also through a button in it. The browser then gives the focus to the page, and a person
 * with a keyboard starts at the top again. So the row that comes into its place gets it: the next one, or the last one.
 * `rows` are the keys in their order. `keyOf` finds the row of an element, and `focus` gets nothing if no row is left.
 */
export function useRowFocus(
  list: RefObject<HTMLElement | null>,
  rows: readonly string[],
  keyOf: (element: Element) => string | undefined,
  focus: (key: string | undefined) => void,
): void {
  const held = useRef<{ key: string; at: number }>(undefined);
  const latest = useRef({ rows, keyOf });
  useLayoutEffect(() => {
    latest.current = { rows, keyOf };
    const own = held.current;
    if (!own) return;
    const at = rows.indexOf(own.key);
    if (at >= 0) {
      own.at = at;
      return;
    }
    held.current = undefined;
    const { activeElement, body } = document;
    // The application can give the focus to something else, for example to a button that brings the row back.
    if (activeElement === null || activeElement === body) focus(rows[Math.min(own.at, rows.length - 1)]);
  });
  useEffect(() => {
    const element = list.current;
    if (!element) return undefined;
    const enter = ({ target }: FocusEvent): void => {
      const key = target instanceof Element ? latest.current.keyOf(target) : undefined;
      held.current = key === undefined ? undefined : { key, at: latest.current.rows.indexOf(key) };
    };
    const leave = ({ target }: FocusEvent): void => {
      // An element that the page removes can also lose the focus with an event.
      queueMicrotask(() => {
        if (target instanceof Node && target.isConnected && !element.contains(document.activeElement))
          held.current = undefined;
      });
    };
    element.addEventListener('focusin', enter);
    element.addEventListener('focusout', leave);
    return () => {
      element.removeEventListener('focusin', enter);
      element.removeEventListener('focusout', leave);
      // The list is hidden, and it takes no focus when it shows again.
      held.current = undefined;
    };
  }, [list]);
}
