// Finds what the reader reads, and how far it moved after the page changed.

interface Point {
  element: Element;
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

/** The id of the item, or of the first item in a group. */
const idOf = (row: Element): string =>
  (row.getAttribute('data-nd-items') ?? '').trim().split(/\s+/)[0] || row.id;

const isSlot = (element: Element): boolean => element.classList.contains('nd-conversation-slot');

export interface PagePlace {
  /** Remembers the first thing that the reader sees, down to the line in it. */
  mark: () => void;
  /**
   * How far it moved down since then. With `scrolled`, a scroll since then does not count, because the reader did it.
   */
  away: (scrolled: boolean) => number;
  /**
   * A script scrolled from here to where the box is now. The wished place stays, and a scroll of the reader before it counts.
   */
  corrected: (from: number, scrolled: boolean) => void;
  /** The first row in view, for a later visit. */
  row: () => { id: string; top: number } | null;
  /** All rows that the reader sees, the first one first. */
  ids: () => string[];
}

export function pagePlace(view: HTMLElement, list: HTMLElement): PagePlace {
  let points: Point[] = [];
  let rows: Point[] = [];
  let position = 0;

  const mark = (): void => {
    position = view.scrollTop;
    points = [];
    rows = [];
    const edge = view.getBoundingClientRect().top;
    const all = [...list.children].filter((element) => !isSlot(element));
    const first = firstBelow(all, edge);
    // The next rows are there for the case that the first one goes away.
    for (const element of all.slice(first, first + 6)) {
      const { top } = element.getBoundingClientRect();
      rows.push({ element, top: top - edge });
      if (top > edge + view.clientHeight) break;
    }
    // The reader pulled the scroll bar below all rows.
    const last = all.at(-1);
    if (rows.length === 0 && last) rows.push({ element: last, top: last.getBoundingClientRect().top - edge });
    // In a high row, the place is the paragraph or the line in it.
    const [row] = rows;
    let element: Element | undefined = row && row.top < 0 ? row.element : undefined;
    while (element) {
      element = [...element.children].slice(0, 500).find((part) => {
        const box = part.getBoundingClientRect();
        return box.height > 0 && box.bottom > edge + 1;
      });
      if (!element) break;
      const { top } = element.getBoundingClientRect();
      points.unshift({ element, top: top - edge });
      if (top >= edge) break;
    }
    points.push(...rows);
  };

  return {
    mark,
    away: (scrolled) => {
      const edge = view.getBoundingClientRect().top - (scrolled ? view.scrollTop - position : 0);
      for (const point of points) {
        let { element } = point;
        if (!element.isConnected || !list.contains(element)) {
          // A row can be in a closed group now.
          const group = element.id === '' ? null : rowOf(list, element.id);
          if (!group) continue;
          element = group;
        }
        // A part of a block that is closed now has no place.
        if (element.getClientRects().length > 0)
          return element.getBoundingClientRect().top - edge - point.top;
      }
      return 0;
    },
    corrected: (from, scrolled) => {
      if (scrolled) for (const point of points) point.top -= from - position;
      position = view.scrollTop;
    },
    row: () => {
      const row = rows.find(({ element }) => idOf(element) !== '');
      return row ? { id: idOf(row.element), top: row.top } : null;
    },
    ids: () => rows.map(({ element }) => idOf(element)).filter((id) => id !== ''),
  };
}
