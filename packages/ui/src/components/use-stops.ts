import { useState, type FocusEvent, type KeyboardEvent, type RefObject } from 'react';

/** The attribute of each control that the arrow keys go to. Its value is the key of the row. */
export const stopAttribute = 'data-nd-stop';

interface Stops {
  /** Tab goes to this row. */
  stop: string | undefined;
  /** For the element around the rows. */
  keys: {
    onFocus: (event: FocusEvent) => void;
    onKeyDown: (event: KeyboardEvent) => void;
  };
}

const rowOf = (target: EventTarget): Element | null =>
  target instanceof Element ? target.closest(`[${stopAttribute}]`) : null;

/** One tab stop for a list of buttons: the last one with the focus, or the chosen one. Up, Down, Home and End go to the others. */
export function useStops(
  list: RefObject<HTMLElement | null>,
  rows: readonly string[],
  chosen?: string,
): Stops {
  const [last, setLast] = useState<string>();
  const stop = [last, chosen].find((key) => key !== undefined && rows.includes(key)) ?? rows[0];
  return {
    stop,
    keys: {
      onFocus: ({ target }) => {
        const key = rowOf(target)?.getAttribute(stopAttribute);
        if (key !== null && key !== undefined) setLast(key);
      },
      onKeyDown: (event) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const all = [...(list.current?.querySelectorAll<HTMLElement>(`[${stopAttribute}]`) ?? [])];
        const at = all.findIndex((element) => element === rowOf(event.target));
        if (at === -1) return;
        const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[event.key];
        if (to === undefined) return;
        // At the end of the list, the page must not scroll.
        event.preventDefault();
        all[to]?.focus();
      },
    },
  };
}
