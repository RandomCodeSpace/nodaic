// Where a popover stands: beside its anchor, at the side with room, and completely in the part of the window that a person
// sees. The rules are those of Floating UI with `flip`, `shift` and `size`, without its code.

import type { Box } from './anchor.ts';
import { isRtl } from './direction.ts';
import { inside, onChange } from './window-place.ts';

export type Side = 'top' | 'bottom' | 'left' | 'right';
export type Align = 'start' | 'center' | 'end';

export interface Wish {
  side: Side;
  align: Align;
  /** The space to the anchor. */
  gap: number;
  /** How much of the popover must stay beside the anchor, for its arrow. */
  least?: number;
  /** The space to the edge of the window. A side needs one pixel more, or a popover that fills it would change the side. */
  edge?: number;
}

const space = 8;
const opposite = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as const;
const turned = { start: 'end', end: 'start', center: 'center' } as const;

const isUpright = (side: Side): boolean => side === 'top' || side === 'bottom';

/** The part of the window that a person sees. The keyboard of a phone makes it smaller. */
function seen(): Box {
  const view = window.visualViewport;
  const { clientWidth, clientHeight } = document.documentElement;
  const [left, top] = [view?.offsetLeft ?? 0, view?.offsetTop ?? 0];
  return {
    left,
    top,
    right: left + (view?.width ?? clientWidth),
    bottom: top + (view?.height ?? clientHeight),
  };
}

interface Size {
  width: number;
  height: number;
}

/** The place before a limit moves it. */
function wished(
  from: Box,
  { width, height }: Size,
  side: Side,
  align: Align,
  gap: number,
  rtl: boolean,
): Box {
  let left: number;
  let top: number;
  if (isUpright(side)) {
    const atLeft = (align === 'start') !== rtl;
    left =
      align === 'center' ? (from.left + from.right - width) / 2 : atLeft ? from.left : from.right - width;
    top = side === 'top' ? from.top - gap - height : from.bottom + gap;
  } else {
    left = side === 'left' ? from.left - gap - width : from.right + gap;
    top =
      align === 'center'
        ? (from.top + from.bottom - height) / 2
        : align === 'start'
          ? from.top
          : from.bottom - height;
  }
  return { left, top, right: left + width, bottom: top + height };
}

/** Moves it along its anchor into the window, but not away from the anchor. */
function shifted(box: Box, from: Box, view: Box, side: Side, { least = 0, edge = space }: Wish): Box {
  const [low, high] = isUpright(side) ? (['left', 'right'] as const) : (['top', 'bottom'] as const);
  const size = box[high] - box[low];
  const near = inside(box[low], size, view[low] + edge, view[high] - edge);
  const start = Math.max(from[low] - size + least, Math.min(near, from[high] - least));
  return { ...box, [low]: start, [high]: start + size };
}

/** The first place with room. Without one, it is the one that loses the least. */
function choose(from: Box, size: Size, view: Box, wish: Wish, rtl: boolean): [Side, Align] {
  const { side, align, gap, edge = space } = wish;
  const across: Side[] = isUpright(side) ? (rtl ? ['left', 'right'] : ['right', 'left']) : ['bottom', 'top'];
  const aligns = align === 'center' ? [align] : [align, turned[align]];
  const all = [
    ...[side, opposite[side]].flatMap((to) => aligns.map((at) => [to, at] as const)),
    ...aligns.flatMap((at) => across.map((to) => [to, at] as const)),
  ];
  const tried: { place: [Side, Align]; main: number; first: number; all: number }[] = [];
  for (const [to, at] of all) {
    // It goes to a different axis only if both sides of its own one have no room.
    if (
      isUpright(to) !== isUpright(side) &&
      tried.some(({ place, main }) => isUpright(place[0]) === isUpright(side) && main <= 0)
    )
      break;
    let box = wished(from, size, to, at, gap, rtl);
    if (align === 'center') box = shifted(box, from, view, to, wish);
    const over = (edgeOf: Side): number => {
      const room = edge + 1 + (edgeOf === opposite[side] ? 1 : 0);
      return edgeOf === 'top' || edgeOf === 'left'
        ? view[edgeOf] + room - box[edgeOf]
        : box[edgeOf] - view[edgeOf] + room;
    };
    const upright = isUpright(to);
    // The edge that the popover grows to from its anchor
    let far: Side = upright
      ? (at === 'start') !== rtl
        ? 'right'
        : 'left'
      : at === 'start'
        ? 'bottom'
        : 'top';
    if (upright ? from.right - from.left > size.width : from.bottom - from.top > size.height)
      far = opposite[far];
    const [main, first, second] = [over(to), over(far), over(opposite[far])];
    if (main <= 0 && first <= 0 && second <= 0) return [to, at];
    tried.push({
      place: [to, at],
      main,
      first,
      all: Math.max(0, main) + Math.max(0, first) + Math.max(0, second),
    });
  }
  const fits = tried.filter(({ main }) => main <= 0).toSorted((a, b) => a.first - b.first)[0];
  const best = tried
    .filter(({ place: [to] }) => isUpright(to) || !isUpright(side))
    .toSorted((a, b) => a.all - b.all)[0];
  return (fits ?? best)?.place ?? [side, align];
}

/** The popup, or the part of it that scrolls, can hide a part of its height. */
function hidden(popup: HTMLElement): number {
  const { scrollHeight, clientHeight } = popup.querySelector(`.nd-popover-body > .nd-body`) ?? popup;
  return Math.max(0, scrollHeight - clientHeight);
}

function set(box: HTMLElement, name: string, value: string): void {
  if (box.style.getPropertyValue(name) !== value) box.style.setProperty(name, value);
}

/**
 * Tells the styles how large the popup can be. All parts of the popup inherit it, and so a write gives each of them its styles
 * again. Most popups are smaller than the limit, and then they need no write.
 */
function limit(box: HTMLElement, name: 'width' | 'height', most: number, size: number): void {
  const property = `--available-${name}`;
  if (size > most || box.style.getPropertyValue(property) !== '') set(box, property, `${String(most)}px`);
}

/** Puts the box with the popup beside `from`. The result says where it stands. */
export function placePopover(box: HTMLElement, popup: HTMLElement, from: Box, wish: Wish): Side {
  const view = seen();
  const { gap, edge = space } = wish;
  const rtl = isRtl(box);
  const [wide, high] = [view.right - view.left - 2 * edge, view.bottom - view.top - 2 * edge];
  // Its natural width
  limit(box, 'width', wide, popup.offsetWidth);
  const size = {
    width: popup.offsetWidth,
    height: Math.min(popup.offsetHeight + hidden(popup), document.documentElement.clientHeight),
  };
  const [side, align] = choose(from, size, view, wish, rtl);
  const room = {
    top: from.top - gap - view.top - edge,
    bottom: view.bottom - edge - from.bottom - gap,
    left: from.left - gap - view.left - edge,
    right: view.right - edge - from.right - gap,
  }[side];
  limit(box, 'width', isUpright(side) ? wide : Math.min(wide, room), size.width);
  limit(box, 'height', isUpright(side) ? Math.min(high, room) : high, popup.offsetHeight);
  const now = { width: popup.offsetWidth, height: popup.offsetHeight };
  const to = shifted(wished(from, now, side, align, gap, rtl), from, view, side, wish);
  const isSeen =
    from.bottom > view.top && from.top < view.bottom && from.right > view.left && from.left < view.right;
  // Something as large as the window has no room beside it. Then the popover covers it, so that a person can reach it.
  if (isSeen && isUpright(side)) to.top = inside(to.top, now.height, view.top + edge, view.bottom - edge);
  else if (isSeen) to.left = inside(to.left, now.width, view.left + edge, view.right - edge);
  const { devicePixelRatio: dots } = window;
  const pixels = (value: number): string => `${String(Math.round(value * dots) / dots)}px`;
  set(box, 'translate', `${pixels(to.left)} ${pixels(to.top)}`);
  if (box.dataset['side'] !== side) box.dataset['side'] = side;
  return side;
}

/** Runs `update` now, and when the anchor, the popup or the window changes. The result ends it. */
export function followAnchor(popup: HTMLElement, anchor: Element | null, update: () => void): () => void {
  // It only reads, so it comes before the first write of `update`.
  const end = anchor ? watchPlace(anchor, update) : undefined;
  const stop = onChange((event) => {
    // The popup itself scrolls.
    if (!(event?.target instanceof Node && popup.contains(event.target))) update();
  });
  const size = new ResizeObserver(update);
  size.observe(popup);
  if (anchor) size.observe(anchor);
  return () => {
    stop();
    size.disconnect();
    end?.();
  };
}

/**
 * Tells when an element moves because something else in the page changed, which no event says. The browser watches the exact
 * place of the element: as soon as a part of it is out of this place, it moved. At rest, this costs nothing.
 */
export function watchPlace(element: Element, moved: () => void): () => void {
  let watch: IntersectionObserver | undefined;
  let later: ReturnType<typeof setTimeout> | undefined;
  const start = (seenPart: number): void => {
    watch?.disconnect();
    const { left, top, right, bottom, width, height } = element.getBoundingClientRect();
    if (width === 0 || height === 0) return;
    const { clientWidth, clientHeight } = document.documentElement;
    const margins = [top, clientWidth - right, clientHeight - bottom, left];
    let isFirst = true;
    const see = ([entry]: IntersectionObserverEntry[]): void => {
      const part = entry?.intersectionRatio ?? 0;
      const now = element.getBoundingClientRect();
      const isSame = now.left === left && now.top === top && now.right === right && now.bottom === bottom;
      if (isFirst) {
        isFirst = false;
        // A list cuts it. From now on, a different part of it is a movement.
        if (isSame && part !== seenPart) {
          if (part > 0) start(part);
          // Nothing of it is in view.
          else later = setTimeout(start, 1000, 1e-7);
          return;
        }
        if (isSame) return;
      }
      moved();
      start(1);
    };
    watch = new IntersectionObserver(see, {
      root: document,
      rootMargin: margins.map((margin) => `${String(-Math.floor(margin))}px`).join(' '),
      threshold: seenPart,
    });
    watch.observe(element);
  };
  start(1);
  return () => {
    clearTimeout(later);
    watch?.disconnect();
  };
}
