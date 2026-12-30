import { useEffect, type RefObject } from 'react';

export type EdgeSide = 'top' | 'bottom';

/** The box that a sticky element sticks to: also one that only cuts, because the browser takes it too. */
function boxAround(element: Element): Element | Document {
  for (let box = element.parentElement; box && box !== document.body; box = box.parentElement)
    if (!/^(visible|clip)$/.test(getComputedStyle(box).overflowY)) return box;
  return document;
}

/**
 * Gives `bar` the attribute `data-edge` while content is behind it. The browser tells it one time for each change, so a
 * scroll runs no script.
 *
 * A sticky bar of the class `nd-edge-stick` goes 1 px over the edge of the box as soon as it sticks. With `mark`, the bar
 * is outside the box, and `mark` is the first pixel of the content.
 */
export function useEdge(
  bar: RefObject<Element | null>,
  { side, mark = bar, on = true }: { side: EdgeSide; mark?: RefObject<Element | null>; on?: boolean },
): void {
  useEffect(() => {
    const element = bar.current;
    const seen = mark.current;
    if (!on || !element || !seen) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const last = entries.at(-1);
        if (!last?.rootBounds) return;
        const { boundingClientRect: box, rootBounds: view } = last;
        const over = side === 'top' ? box.top < view.top : box.bottom > view.bottom;
        // A part that is not displayed has no size.
        element.toggleAttribute('data-edge', over && box.height > 0);
      },
      // The end of a scroll can be a part of a pixel before the end of the content.
      { root: boxAround(seen), rootMargin: '0.5px', threshold: 1 },
    );
    observer.observe(seen);
    return () => {
      observer.disconnect();
      element.removeAttribute('data-edge');
    };
  }, [bar, mark, side, on]);
}
