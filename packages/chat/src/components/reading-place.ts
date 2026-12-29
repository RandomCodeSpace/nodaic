// Keeps what the reader reads in its place while something above it changes. A browser with scroll anchoring does it
// alone, but not at the very start of the list, where older messages come in. Safari never does it.

interface Point {
  element: Element;
  /** How far it is below the edge of the box. */
  top: number;
}

export interface ReadingPlace {
  /** Remembers the first thing that the reader sees. */
  mark: () => void;
  /** The content changed: scrolls by the same distance as the content moved. */
  hold: () => void;
  /** The reader scrolled. Safari can give a message its real height in the same step. */
  scrolled: () => void;
}

/** The first of these that ends below the edge. Each one is below the one before it. */
function firstBelow(all: ArrayLike<Element>, edge: number, from: number, to: number): number {
  let [low, high] = [from, to];
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if ((all[middle]?.getBoundingClientRect().bottom ?? Infinity) > edge + 1) high = middle;
    else low = middle + 1;
  }
  return low;
}

/** False while the browser skips the content of a message. Then the places in it are wrong. */
function isDrawn(part: Element | null): boolean {
  // Safari 16 does not know the function, and it skips nothing.
  return typeof part?.checkVisibility !== 'function' || part.checkVisibility({ contentVisibilityAuto: true });
}

function slot(element: Element | null): number {
  return element?.classList.contains('nd-conversation-slot') ? 1 : 0;
}

export function readingPlace(view: HTMLElement, list: HTMLElement): ReadingPlace {
  let points: Point[] = [];
  let position = 0;
  const anchored =
    CSS.supports('overflow-anchor', 'auto') &&
    getComputedStyle(view).getPropertyValue('overflow-anchor') !== 'none';

  const mark = (): void => {
    points = [];
    position = view.scrollTop;
    if (position >= 1 && anchored) return;
    const edge = view.getBoundingClientRect().top;
    const all = list.children;
    // The start and the end of the list are no messages. A button for older messages must not hold the place.
    const last = all.length - slot(list.lastElementChild);
    const first = firstBelow(all, edge, slot(list.firstElementChild), last);
    let element = all[first];
    // In a high message, the place is the paragraph or the line in it.
    while (element) {
      const { top } = element.getBoundingClientRect();
      points.unshift({ element, top: top - edge });
      if (top >= edge) return;
      if (!isDrawn(element.firstElementChild)) break;
      const inner: Element[] = [...element.children].slice(0, 500);
      element = inner.find((part) => {
        const box = part.getBoundingClientRect();
        return box.height > 0 && box.bottom > edge + 1;
      });
    }
    // The browser did not draw this message yet, or only its empty lower edge is in view. Its height can still change,
    // so the next message is the better place.
    const next = first + 1 < last ? all[first + 1] : undefined;
    if (!next) return;
    const { top } = next.getBoundingClientRect();
    if (top < edge + view.clientHeight) points.unshift({ element: next, top: top - edge });
  };

  const hold = (): void => {
    // React can draw a part again, and then its message is still there.
    const point = points.find(({ element }) => element.isConnected);
    if (!point) {
      mark();
      return;
    }
    const top = point.element.getBoundingClientRect().top - view.getBoundingClientRect().top;
    // The reader can have scrolled since then, and that is no fault.
    const by = top - point.top + (view.scrollTop - position);
    if (Math.abs(by) >= 1) view.scrollTop += by;
    mark();
  };

  return {
    mark,
    hold,
    scrolled: () => {
      if (anchored) mark();
      else hold();
    },
  };
}
