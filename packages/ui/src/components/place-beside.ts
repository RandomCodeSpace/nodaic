// The place of a popup above or below something: a list of choices, a card, or the actions of a selected text.

type Side = 'top' | 'bottom';

/** The space between the popup and what it belongs to, and between the popup and the edge of the window. */
const gap = 6;
const edge = 8;

/**
 * Where a popup goes in the page. A dialog hides what is outside of it from a screen reader, and takes the focus back
 * from there.
 */
export function popupTarget(control: Element, container: HTMLElement | undefined): Element {
  const around = control.closest('dialog, [data-base-ui-portal]');
  return around && !(container && around.contains(container)) ? around : (container ?? document.body);
}

/** The side with room for this height, and its room. It is the other side only if that has more room. */
export function roomBeside(from: DOMRect, side: Side, height: number): { side: Side; room: number } {
  // The keyboard of a phone makes only the visual part smaller.
  const view = window.visualViewport;
  const start = view?.offsetTop ?? 0;
  const end = start + (view?.height ?? document.documentElement.clientHeight);
  const room = { top: from.top - start - gap - edge, bottom: end - from.bottom - gap - edge };
  const other = side === 'top' ? 'bottom' : 'top';
  const to = room[side] < height && room[other] > room[side] ? other : side;
  return { side: to, room: room[to] };
}

/** How far each box is moved now. */
const moves = new WeakMap<HTMLElement, { x: number; y: number }>();

/**
 * Where a box would be without its move. A parent with a transform also changes this. The move stays while the browser
 * measures: without it, the browser would do its layout one time more.
 */
export function unmoved(box: HTMLElement): DOMRect {
  const { x, y, width, height } = box.getBoundingClientRect();
  const last = moves.get(box);
  return new DOMRect(x - (last?.x ?? 0), y - (last?.y ?? 0), width, height);
}

export function moveTo(box: HTMLElement, x: number, y: number): void {
  const next = { x: Math.round(x), y: Math.round(y) };
  const last = moves.get(box);
  if (last?.x === next.x && last.y === next.y) return;
  moves.set(box, next);
  box.style.translate = `${String(next.x)}px ${String(next.y)}px`;
}

/**
 * Moves a fixed box beside a place in the window. It starts at the same edge, or it has the same middle. It stays in the
 * width of `inside` too, if it has room there.
 */
export function moveBeside(
  box: HTMLElement,
  from: DOMRect,
  side: Side,
  align: 'left' | 'center' | 'right',
  inside?: DOMRect,
): void {
  const zero = unmoved(box);
  const wished = {
    left: from.left,
    center: from.left + (from.width - zero.width) / 2,
    right: from.right - zero.width,
  }[align];
  const last = document.documentElement.clientWidth - zero.width - edge;
  const within = inside !== undefined && inside.width >= zero.width;
  const start = within ? Math.max(edge, inside.left) : edge;
  const end = within ? Math.min(last, inside.right - zero.width) : last;
  const x = Math.max(start, Math.min(wished, end)) - zero.left;
  const y = side === 'top' ? from.top - gap - zero.bottom : from.bottom + gap - zero.top;
  if (box.dataset['side'] !== side) box.dataset['side'] = side;
  moveTo(box, x, y);
}
