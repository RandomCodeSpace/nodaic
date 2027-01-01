// The keyboard in a `StepList`: the list is one stop of the Tab key, and the arrow keys go from line to line in it.

import { useLayoutEffect } from '@nodaic/ui/internal';
import { useState, type FocusEvent, type KeyboardEvent, type RefObject } from 'react';

const line = 'button:is(.nd-work-line, .nd-work-press)';

/** The lines that open something, also in an open group. What is in a step has its own keys. */
const linesOf = (list: Element): HTMLElement[] =>
  [...list.querySelectorAll<HTMLElement>(line)].filter(
    (one) => one.closest('.nd-work-list, .nd-work-detail, .nd-work-below') === list,
  );

interface LineStops {
  watch: (list: HTMLElement) => () => void;
  onFocus: (event: FocusEvent<HTMLElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}

/** A step gives its button no stop of its own. This makes one of them the stop: the last one that had the focus. */
function createLineStops(): LineStops {
  let stop: HTMLElement | undefined;
  let used = false;
  const set = (next: HTMLElement | undefined): void => {
    if (stop) stop.tabIndex = -1;
    if (next) next.tabIndex = 0;
    stop = next;
  };
  return {
    watch: (list) => {
      const update = (): void => {
        if (used && stop && list.contains(stop)) return;
        // A box above a message field starts at its end, so there the last line is in view.
        const lines = linesOf(list);
        set(list.closest('[data-nd-end]') ? lines.at(-1) : lines[0]);
      };
      update();
      const watcher = new MutationObserver(update);
      watcher.observe(list, { childList: true, subtree: true });
      return () => watcher.disconnect();
    },
    onFocus: ({ target, currentTarget }) => {
      const own = linesOf(currentTarget).find((one) => one === target);
      if (!own) return;
      used = true;
      set(own);
    },
    onKeyDown: (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const lines = linesOf(event.currentTarget);
      const at = lines.findIndex((one) => one === event.target);
      if (at === -1) return;
      const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: lines.length - 1 }[event.key];
      if (to === undefined) return;
      // At the end of the list, the page must not scroll.
      event.preventDefault();
      lines[to]?.focus();
    },
  };
}

export function useLineStops(list: RefObject<HTMLElement | null>): Omit<LineStops, 'watch'> {
  const [stops] = useState(createLineStops);
  useLayoutEffect(() => (list.current ? stops.watch(list.current) : undefined), [stops, list]);
  return stops;
}
