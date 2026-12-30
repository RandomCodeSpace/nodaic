// Finds what the reader reads, and how far it moved after the page changed.

interface Point {
  element: Element;
  /** The ids of its item, if it has one. */
  id: string;
  /** How far it is below the edge of the box. */
  top: number;
}

/** The element of an item, or the group that holds it. */
export function rowOf(list: Element, id: string): Element | null {
  const root = list.getRootNode();
  const row = (root instanceof ShadowRoot ? root : document).getElementById(id);
  if (row && list.contains(row)) return row;
  return list.querySelector(`[data-nd-items~="${CSS.escape(id)}"]`);
}

/** The first of these that ends below the edge. Each one is below the one before it. */
function firstBelow(all: ArrayLike<Element>, edge: number): number {
  let [low, high] = [0, all.length];
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if ((all[middle]?.getBoundingClientRect().bottom ?? Infinity) > edge + 1) high = middle;
    else low = middle + 1;
  }
  return low;
}

const isSlot = (element: Element): boolean => element.classList.contains('nd-conversation-slot');

export interface PagePlace {
  /** Remembers the first thing that the reader sees, down to the line in it. */
  mark: () => void;
  /** How far it moved down since then. A scroll of the reader does not count. */
  away: () => number;
  /** The first row in view, for a later visit. */
  row: () => { id: string; top: number } | null;
  /** The reader sees no row, only the empty room of pages that went out. */
  isLost: () => boolean;
}

export function pagePlace(view: HTMLElement, list: HTMLElement): PagePlace {
  let points: Point[] = [];
  let position = 0;
  let lost = false;

  const mark = (): void => {
    points = [];
    position = view.scrollTop;
    const edge = view.getBoundingClientRect().top;
    const rows = list.children;
    let at = firstBelow(rows, edge);
    while (rows[at] && isSlot(rows[at] ?? list)) at += 1;
    const end = edge + view.clientHeight;
    const box = list.getBoundingClientRect();
    lost = box.bottom <= edge || box.top >= end;
    const take = (element: Element): number => {
      const { top } = element.getBoundingClientRect();
      points.push({ element, id: element.id, top: top - edge });
      return top;
    };
    let element: Element | undefined = rows[at];
    const inside: Point[] = [];
    // In a high row, the place is the paragraph or the line in it.
    while (element) {
      const { top } = element.getBoundingClientRect();
      inside.unshift({ element, id: element.id, top: top - edge });
      if (top >= edge) break;
      element = [...element.children].slice(0, 500).find((part) => {
        const inner = part.getBoundingClientRect();
        return inner.height > 0 && inner.bottom > edge + 1;
      });
    }
    points = inside;
    // If the row goes away, the next ones in view can still be there.
    for (let next = at + 1; next < at + 5; next += 1) {
      const row = rows[next];
      if (!row || isSlot(row) || take(row) > end) break;
    }
  };

  const topOf = (element: Element): number =>
    element.getBoundingClientRect().top - view.getBoundingClientRect().top;

  return {
    mark,
    away: () => {
      const moved = view.scrollTop - position;
      for (const point of points) {
        let { element } = point;
        if (!element.isConnected || !list.contains(element)) {
          // A row can be in a closed group now. An old group with it is one of the next points.
          const group = point.id === '' ? null : rowOf(list, point.id);
          if (!group) continue;
          element = group;
        }
        return topOf(element) + moved - point.top;
      }
      return 0;
    },
    row: () => {
      // The outer row has an id, and a part of it can have one too.
      const row = points.findLast(({ id, element }) => id !== '' && element.parentElement === list);
      const point = row ?? points.find(({ id }) => id !== '');
      return point ? { id: point.id, top: point.top } : null;
    },
    isLost: () => lost,
  };
}
