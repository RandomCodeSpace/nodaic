import type { Point } from './menu-control.ts';

/** Where a list wants to be. A submenu goes to the side of its row. */
export type Wish = { side: 'top' | 'bottom'; align: 'start' | 'end' } | { side: 'beside'; align?: never };

type Side = 'top' | 'bottom' | 'left' | 'right';

/** The space to the edge of the window. */
const edge = 8;
/** The space to the button. */
const gap = 4;

/** Where each box is now. A value that stays the same is not written again, so the browser has nothing to do. */
const places = new WeakMap<
  HTMLElement,
  { x: number; y: number; room: number; side: Side; narrow: number | undefined }
>();

/** A submenu beside its row is not narrower than this. */
const least = 160;

/**
 * Puts a list beside its button, in the window. The side stays the same while the list is open: if the content becomes
 * higher, the list scrolls, and it does not cover its button.
 */
export function place(
  box: HTMLElement,
  list: HTMLElement,
  control: Element | null,
  point: Point | undefined,
  wish: Wish,
  kept: Side | undefined,
): Side {
  const last = places.get(box);
  const direction = control ? getComputedStyle(control).direction : 'ltr';
  const rtl = direction === 'rtl';
  // A new direction makes the browser look at each item again, so it is only here if the page does not give it.
  if (getComputedStyle(box).direction !== direction) box.dir = direction;
  const { clientWidth, clientHeight } = document.documentElement;
  const from = point
    ? new DOMRect(point.x, point.y, 0, 0)
    : (control?.getBoundingClientRect() ?? new DOMRect(edge, edge, 0, 0));
  if (last?.narrow !== undefined) {
    box.style.minInlineSize = '';
    box.style.inlineSize = '';
  }
  let now = list.getBoundingClientRect();
  let { width } = now;
  const free = Math.floor(Math.max(from.left, clientWidth - from.right) - 2 - edge);
  // On a phone, a submenu gets narrower before it covers the items of its parent.
  const narrow = wish.side === 'beside' && !point && width > free && free >= least ? free : undefined;
  if (narrow !== undefined) {
    box.style.minInlineSize = '0';
    box.style.inlineSize = `${String(narrow)}px`;
    now = list.getBoundingClientRect();
    width = now.width;
  }
  // A parent with a transform moves the zero of the box.
  const zero = { left: now.left - (last?.x ?? 0), top: now.top - (last?.y ?? 0) };
  const full = list.scrollHeight + list.offsetHeight - list.clientHeight;
  const space = point ? 0 : wish.side === 'beside' ? 2 : gap;

  const beside = { left: from.left - 2 - edge, right: clientWidth - from.right - 2 - edge };
  const [forward, backward] = rtl ? (['left', 'right'] as const) : (['right', 'left'] as const);
  const above = from.top - space - edge;
  const below = clientHeight - from.bottom - space - edge;
  const upright = (first: 'top' | 'bottom'): Side => {
    const [here, there] = first === 'top' ? [above, below] : [below, above];
    return full <= here || here >= there ? first : first === 'top' ? 'bottom' : 'top';
  };
  const side =
    kept ??
    (wish.side !== 'beside'
      ? upright(wish.side)
      : width <= beside[forward]
        ? forward
        : width <= beside[backward]
          ? backward
          : upright('bottom'));

  let x: number;
  let y: number;
  let room: number;
  if (side === 'left' || side === 'right') {
    x = side === 'right' ? from.right + 2 : from.left - 2 - width;
    // The first item is level with the row.
    y = from.top - 5;
    room = clientHeight - 2 * edge;
  } else {
    // In a right-to-left page, the start is on the right.
    x = (wish.align === 'end') === rtl ? from.left : from.right - width;
    room = side === 'top' ? above : below;
    // A context menu has no button that it could cover.
    if (point && full > room) room = clientHeight - 2 * edge;
    // With very little room, a few items must still show.
    room = Math.max(room, 96);
    y = side === 'top' ? from.top - space - Math.min(full, room) : from.bottom + space;
  }
  room = Math.floor(room);
  const inside = (value: number, size: number, all: number): number =>
    Math.max(edge, Math.min(value, all - size - edge));
  x = inside(x, width, clientWidth);
  y = inside(y, Math.min(full, room), clientHeight);
  const next = { x: Math.round(x - zero.left), y: Math.round(y - zero.top), room, side, narrow };
  if (last?.side !== side) box.dataset['side'] = side;
  if (last?.room !== room) list.style.maxBlockSize = `${String(room)}px`;
  if (last?.x !== next.x || last.y !== next.y)
    box.style.translate = `${String(next.x)}px ${String(next.y)}px`;
  places.set(box, next);
  return side;
}
