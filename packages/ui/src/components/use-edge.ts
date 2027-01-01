import { useEffect, useRef, type RefObject } from 'react';
import { watchBoxes } from './watch-boxes.ts';

export type EdgeSide = 'top' | 'bottom';

type Box = RefObject<Element | null>;

/** A box that scrolls, or more than one. */
export type EdgeBoxes = Box | readonly Box[];

/** The box that a sticky element sticks to: also one that only cuts, because the browser takes it too. */
function boxAround(element: Element): Element | Document {
  for (let box = element.parentElement; box && box !== document.body; box = box.parentElement)
    if (!/^(visible|clip)$/.test(getComputedStyle(box).overflowY)) return box;
  return document;
}

function elementsOf(of: EdgeBoxes | undefined): Element[] {
  if (!of) return [];
  const refs = 'current' in of ? [of] : of;
  return refs.flatMap(({ current }) => (current instanceof Element ? [current] : []));
}

interface Edge {
  side: EdgeSide;
  /**
   * The boxes that the bar stands beside. The edge comes if one of them has content behind the bar. A ref can be empty for
   * some time, and its box can change. Without `of`, the bar is in its box and has the class `nd-edge-stick`.
   */
  of?: EdgeBoxes | undefined;
  /** In place of `of`: the first or the last pixel of the content, if a component draws it in the box itself. */
  mark?: Box | undefined;
  /** The box that has the `mark`. Without it, the browser calculates the styles of the elements around the mark. */
  around?: Box | undefined;
  on?: boolean;
  /** The browser scrolls a control with the focus beside the bar, and not behind it. Only for a bar in its box. */
  room?: boolean;
}

/**
 * Gives `bar` the attribute `data-edge` while content is behind it. The browser tells it one time for each change, so a
 * scroll runs no script. The class `nd-edge` draws the edge, and `data-side="bottom"` is for a foot.
 *
 * A sticky bar of the class `nd-edge-stick` goes 2 px over the edge of the box as soon as it sticks.
 */
export function useEdge(
  bar: RefObject<HTMLElement | null>,
  { side, of, mark, around: known, on = true, room = false }: Edge,
): void {
  const beside = of !== undefined;
  const latest = useRef(of);
  const watcher = useRef<ReturnType<typeof watchBoxes>>(undefined);
  useEffect(() => {
    latest.current = of;
    watcher.current?.check();
  });
  useEffect(() => {
    if (!on || !beside || !bar.current) return undefined;
    const own = watchBoxes(bar.current, side, () => elementsOf(latest.current));
    watcher.current = own;
    return () => {
      watcher.current = undefined;
      own.stop();
    };
  }, [bar, side, on, beside]);

  useEffect(() => {
    const element = bar.current;
    const seen = (mark ?? bar).current;
    if (!on || beside || !element || !seen) return undefined;
    const around = known?.current ?? boxAround(seen);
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
  }, [bar, mark, known, side, on, room, beside]);
}
