import { useEffect, type RefObject } from 'react';

export type EdgeSide = 'top' | 'bottom';

/** The box that a sticky element sticks to: also one that only cuts, because the browser takes it too. */
function boxAround(element: Element): Element | Document {
  for (let box = element.parentElement; box && box !== document.body; box = box.parentElement)
    if (!/^(visible|clip)$/.test(getComputedStyle(box).overflowY)) return box;
  return document;
}

/** The box in the content that scrolls in place of the box around it, for example a long list that fills a panel. */
function boxIn(content: Element): HTMLElement | null {
  let box = content;
  for (let depth = 0; depth < 6; depth++) {
    const first = [...box.children].find((part) => part.getBoundingClientRect().height > 1);
    if (!(first instanceof HTMLElement)) return null;
    if (/^(auto|scroll)$/.test(getComputedStyle(first).overflowY)) return first;
    box = first;
  }
  return null;
}

/**
 * The same as `useEdge` for a box in the content of a panel. This box has no mark, so the observer looks at a line of 1 px
 * above it: the start of its content comes into this line with the first step of a scroll. Call `look` after each change
 * of the content.
 */
export function watchInside(bar: Element, content: Element): { look: () => void; stop: () => void } {
  let watched: Element | null = null;
  let observer: IntersectionObserver | undefined;
  const stop = (): void => {
    observer?.disconnect();
    bar.removeAttribute('data-edge-inside');
  };
  const look = (): void => {
    const box = boxIn(content);
    const start = [...(box?.children ?? [])].find((part) => part.getBoundingClientRect().height > 1) ?? null;
    if (start === watched) return;
    watched = start;
    stop();
    if (!start) return;
    observer = new IntersectionObserver(
      (entries) =>
        bar.toggleAttribute('data-edge-inside', (entries.at(-1)?.intersectionRect.height ?? 0) > 0.5),
      { root: box, rootMargin: '1px 0px -100% 0px', threshold: [0, 1e-7] },
    );
    observer.observe(start);
  };
  look();
  return { look, stop };
}

/**
 * Gives `bar` the attribute `data-edge` while content is behind it. The browser tells it one time for each change, so a
 * scroll runs no script.
 *
 * A sticky bar of the class `nd-edge-stick` goes 2 px over the edge of the box as soon as it sticks. With `mark`, the bar
 * is outside the box, and `mark` is the first pixel of the content.
 */
export function useEdge(
  bar: RefObject<Element | null>,
  {
    side,
    mark = bar,
    on = true,
    room = false,
  }: {
    side: EdgeSide;
    mark?: RefObject<Element | null>;
    on?: boolean;
    /** The browser scrolls a control with the focus beside the bar, and not behind it. */
    room?: boolean;
  },
): void {
  useEffect(() => {
    const element = bar.current;
    const seen = mark.current;
    if (!on || !element || !seen) return undefined;
    const around = boxAround(seen);
    const scroller = around instanceof HTMLElement ? around : document.documentElement;
    const padding = side === 'top' ? 'scroll-padding-block-start' : 'scroll-padding-block-end';
    const makesRoom = room && !scroller.style.getPropertyValue(padding);
    const observer = new IntersectionObserver(
      (entries) => {
        const last = entries.at(-1);
        if (!last?.rootBounds) return;
        const { boundingClientRect: box, rootBounds: view } = last;
        if (makesRoom) scroller.style.setProperty(padding, `${String(Math.ceil(box.height))}px`);
        const over = side === 'top' ? box.top < view.top : box.bottom > view.bottom;
        // A part that is not displayed has no size.
        element.toggleAttribute('data-edge', over && box.height > 0);
      },
      // Safari on a Mac scrolls by complete pixels, so the end of a scroll can be almost 1 px before the end of the content.
      { root: around, rootMargin: '1.5px', threshold: 1 },
    );
    observer.observe(seen);
    return () => {
      observer.disconnect();
      element.removeAttribute('data-edge');
      if (makesRoom) scroller.style.removeProperty(padding);
    };
  }, [bar, mark, side, on, room]);
}
