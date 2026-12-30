// Which items of a long history are in the page. All functions here are pure: React can run them two times, or in a
// different order than the answers came.

export interface PageItem {
  /** The id of the item on the server, and of its element in the page. */
  id: string;
  /**
   * What stays the same if the id changes, for example of a message that the server did not have yet. Use the same value as
   * the React `key` of the row, and the row stays as it is.
   */
  key?: string | undefined;
}

export interface Page<Item extends PageItem> {
  /** The oldest first. */
  items: readonly Item[];
  /** The history has items before the first one. */
  older: boolean;
  /** The history has items after the last one. */
  newer: boolean;
}

/** Items that were in the page. They left an empty room. If the server gave only a part of them again, one end is not known. */
export interface Chunk {
  first?: string | undefined;
  last?: string | undefined;
  count: number;
}

export interface PageWindow<Item extends PageItem> {
  items: readonly Item[];
  /** The server has items before all chunks above. */
  older: boolean;
  /** The server has items after all chunks below. */
  newer: boolean;
  above: readonly Chunk[];
  below: readonly Chunk[];
  /** The number of new starts. After one, nothing that was in the page is a neighbor of what is in it now. */
  start: number;
}

export const empty: PageWindow<never> = {
  items: [],
  older: false,
  newer: false,
  above: [],
  below: [],
  start: 0,
};

export type Side = 'older' | 'newer';

export const keyOf = (item: PageItem): string => item.key ?? item.id;

export function hasMore(window: PageWindow<PageItem>, side: Side): boolean {
  return side === 'older' ? window.above.length > 0 || window.older : window.below.length > 0 || window.newer;
}

/** A new window with this page alone. */
export function startWith<Item extends PageItem>(
  window: PageWindow<Item>,
  page: Page<Item>,
): PageWindow<Item> {
  return { ...page, above: [], below: [], start: window.start + 1 };
}

/**
 * The rooms that stay after this page came into them. The first one is the farthest. A server can give fewer or more items
 * than the room had, and some of them can be gone.
 */
function fill(rooms: readonly Chunk[], page: readonly PageItem[], side: Side): readonly Chunk[] {
  const ids = new Set(page.map(({ id }) => id));
  const [far, near] = side === 'older' ? (['first', 'last'] as const) : (['last', 'first'] as const);
  const full = rooms.findIndex((chunk) => chunk[far] !== undefined && ids.has(chunk[far]));
  const rest = full === -1 ? rooms : rooms.slice(0, full);
  const next = rest.at(-1);
  if (!next || (full !== -1 && !(next[near] !== undefined && ids.has(next[near])))) return rest;
  const count = next.count - (full === -1 ? page.length : 1);
  const others = rest.slice(0, -1);
  return count > 0 ? [...others, { [far]: next[far], count }] : others;
}

/** All rooms, with the items in the page as one of them. */
function allChunks({ items, above, below }: PageWindow<PageItem>): readonly Chunk[] {
  return [...above, { first: items[0]?.id, last: items.at(-1)?.id, count: items.length }, ...below];
}

/** What to read for a room, or null if no item beside it is known. */
export function readFor(
  window: PageWindow<PageItem>,
  chunk: Chunk,
): { before: string } | { after: string } | null {
  const all = allChunks(window);
  const at = all.indexOf(chunk);
  const [next, last] = [all[at + 1]?.first, all[at - 1]?.last];
  if (at === -1) return null;
  if (next !== undefined) return { before: next };
  return last === undefined ? null : { after: last };
}

/** The page of a room came back, and the others stay. `from` says where the page touches the room beside it. */
export function startAtChunk<Item extends PageItem>(
  window: PageWindow<Item>,
  page: Page<Item>,
  chunk: Chunk,
  from: 'before' | 'after',
): PageWindow<Item> {
  const all = allChunks(window);
  const at = all.indexOf(chunk);
  if (at === -1 || page.items.length === 0) return window;
  const [above, below] =
    from === 'before'
      ? [fill(all.slice(0, at + 1), page.items, 'older'), all.slice(at + 1)]
      : [all.slice(0, at), fill(all.slice(at).toReversed(), page.items, 'newer').toReversed()];
  return {
    items: page.items,
    older: above.length > 0 ? window.older : page.older,
    newer: below.length > 0 ? window.newer : page.newer,
    above,
    below,
    start: window.start + 1,
  };
}

/** Adds a page at one side. `next` is the item at this side when the application began to read. */
export function addPage<Item extends PageItem>(
  window: PageWindow<Item>,
  page: Page<Item>,
  side: Side,
  next: string,
): PageWindow<Item> {
  const { items } = window;
  const older = side === 'older';
  const edge = older ? items[0] : items.at(-1);
  // Something else happened since then, for example the reader went to the end.
  if (!edge || edge.id !== next) return window;
  const known = new Set(items.map(keyOf));
  const added = page.items.filter((item) => !known.has(keyOf(item)));
  // A server that says "more" and gives nothing would be asked again and again.
  const more = page[side] && added.length > 0;
  const rooms = older ? window.above : window.below.toReversed();
  const rest = more ? fill(rooms, added, side) : [];
  const goesOn = rest.length > 0 ? window[side] : more;
  return older
    ? { ...window, items: [...added, ...items], above: rest, older: goesOn }
    : { ...window, items: [...items, ...added], below: rest.toReversed(), newer: goesOn };
}

/** Takes the farthest items away. Their room stays. */
export function dropItems<Item extends PageItem>(
  window: PageWindow<Item>,
  side: Side,
  count: number,
): PageWindow<Item> {
  const { items, above, below } = window;
  const older = side === 'older';
  const gone = older ? items.slice(0, count) : items.slice(-count);
  const [first, last] = [gone[0], gone.at(-1)];
  if (count <= 0 || count >= items.length || !first || !last) return window;
  const chunk: Chunk = { first: first.id, last: last.id, count: gone.length };
  return older
    ? { ...window, items: items.slice(count), above: [...above, chunk] }
    : { ...window, items: items.slice(0, -count), below: [chunk, ...below] };
}

/** The newest page came again. It continues the window if they have an item in common. */
export function joinEnd<Item extends PageItem>(window: PageWindow<Item>, page: Page<Item>): PageWindow<Item> {
  const first = page.items[0];
  const at = first ? window.items.findIndex((item) => keyOf(item) === keyOf(first)) : -1;
  if (at === -1) return startWith(window, page);
  return { ...window, items: [...window.items.slice(0, at), ...page.items], below: [], newer: page.newer };
}

/** The place in `items` where the newest items of the application begin, or -1. */
function placeOf(items: readonly PageItem[], live: readonly PageItem[]): number {
  const [first] = live;
  if (!first) return -1;
  // It is near the end.
  return items.findLastIndex((item) => keyOf(item) === keyOf(first));
}

/** False if items can be missing between the page and the newest ones of the application. */
export function isConnected(window: PageWindow<PageItem>, live: readonly PageItem[]): boolean {
  return live.length === 0 || window.items.length === 0 || window.newer || placeOf(window.items, live) !== -1;
}

/** The items to show: the ones of the window, and the newest ones as they are now. */
export function withLive<Item extends PageItem>(
  window: PageWindow<Item>,
  live: readonly Item[],
): readonly Item[] {
  const { items } = window;
  if (live.length === 0) return items;
  if (hasMore(window, 'newer')) {
    // The end is not in the page. An item can still be in both.
    const now = new Map(live.map((item) => [keyOf(item), item]));
    return items.some((item) => now.has(keyOf(item)))
      ? items.map((item) => now.get(keyOf(item)) ?? item)
      : items;
  }
  const at = placeOf(items, live);
  if (at !== -1) return [...items.slice(0, at), ...live];
  const known = new Set(live.map(keyOf));
  return [...items.filter((item) => !known.has(keyOf(item))), ...live];
}

/** The application has other newest items now. The ones that left at the start are a part of the history. */
export function keepLive<Item extends PageItem>(
  window: PageWindow<Item>,
  before: readonly Item[],
): PageWindow<Item> {
  if (before.length === 0 || hasMore(window, 'newer')) return window;
  return { ...window, items: withLive(window, before) };
}

/** Same items in the same order. */
export function isSame(some: readonly PageItem[], others: readonly PageItem[]): boolean {
  return (
    some === others ||
    (some.length === others.length &&
      some.every((item, at) => {
        const other = others[at];
        return other !== undefined && keyOf(item) === keyOf(other);
      }))
  );
}

export const limits = {
  /** Items in the page */
  items: 150,
  /** Bytes in the page */
  bytes: 4 * 1024 * 1024,
  /** Items in one read */
  page: 50,
  /** Items in the first read */
  first: 24,
} as const;

/** The number of items that can leave the page at this side. */
export function surplus<Item extends PageItem>(
  items: readonly Item[],
  side: Side,
  sizeOf?: (item: Item) => number,
): number {
  let count = 0;
  let left = items.length;
  let bytes = sizeOf ? items.reduce((all, item) => all + sizeOf(item), 0) : 0;
  while ((left > limits.items || bytes > limits.bytes) && left > 1) {
    const item = side === 'older' ? items[count] : items[items.length - 1 - count];
    if (sizeOf && item) bytes -= sizeOf(item);
    count += 1;
    left -= 1;
  }
  // One larger chunk costs less than many small ones.
  return count === 0 ? 0 : Math.min(Math.max(count, limits.page), items.length - 1);
}
