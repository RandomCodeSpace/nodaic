// A list must not move under the pointer. While a person uses it, and for a moment after that, the rows that they know keep
// their order. A new row comes in at its own place, and a row that is gone goes away at once.

/** How long the order stays after the last use, in milliseconds. */
const pause = 10_000;

/** The order of last time for the items that are still there, in the places that they have now. */
export function holdOrder<Item extends { id: string }>(
  held: readonly Item[],
  now: readonly Item[],
): readonly Item[] {
  const known = new Set(held.map(({ id }) => id));
  const items = new Map(now.map((item) => [item.id, item]));
  const queue = held.flatMap(({ id }) => items.get(id) ?? []);
  let next = 0;
  const order = now.map((item) => (known.has(item.id) ? (queue[next++] ?? item) : item));
  return order.every((item, at) => item === now[at]) ? now : order;
}

interface Branch {
  id: string;
  rows?: readonly Branch[] | undefined;
}

/** The same for the rows in each section, and for the rows below a row. */
export function holdRows<Item extends Branch>(held: readonly Item[], now: readonly Item[]): readonly Item[] {
  const old = new Map(held.map((item) => [item.id, item.rows]));
  const own = now.map((item) => {
    const before = old.get(item.id);
    const rows = before && item.rows && holdRows(before, item.rows);
    return rows === undefined || rows === item.rows ? item : { ...item, rows };
  });
  const order = holdOrder(held, own);
  return order.every((item, at) => item === now[at]) ? now : order;
}

/** Tells when a person starts to use a list, and when they stopped. The pointer or the focus in it is a use. */
export function watchUse(list: HTMLElement, change: (inUse: boolean) => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let inUse = false;
  let over = false;
  const look = (): void => {
    timer = undefined;
    if (over || list.contains(document.activeElement)) return;
    inUse = false;
    change(false);
  };
  const use = (event: Event): void => {
    if (event.type === 'pointerenter') over = true;
    if (event.type === 'pointerleave') over = false;
    if (!inUse) change(true);
    inUse = true;
    clearTimeout(timer);
    timer = setTimeout(look, pause);
  };
  const names = ['pointerenter', 'pointerleave', 'focusin', 'focusout', 'keydown', 'scroll'];
  for (const name of names) list.addEventListener(name, use, { passive: true });
  return () => {
    clearTimeout(timer);
    for (const name of names) list.removeEventListener(name, use);
  };
}
