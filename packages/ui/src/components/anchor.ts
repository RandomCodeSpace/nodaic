import type { RefObject } from 'react';

/** A place in the window, in CSS pixels. Without a size, it is a point. A `DOMRect` fits too. */
export interface AnchorRect {
  x: number;
  y: number;
  width?: number;
  height?: number;
}

/** What a popup stands at: an element or its ref, a selected text (`getSelection()?.getRangeAt(0)`), or a rectangle. */
export type PopupAnchor = Element | RefObject<Element | null> | Range | AnchorRect;

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** What the application gave, without its ref. JavaScript can give something else. */
function known(anchor: PopupAnchor | null | undefined): Element | Range | AnchorRect | null {
  if (!(anchor instanceof Object)) return null;
  if ('current' in anchor) return anchor.current;
  return anchor instanceof Element || anchor instanceof Range || Number.isFinite(anchor.x + anchor.y)
    ? anchor
    : null;
}

/** The element of an anchor, or the one with the text in it. */
export function elementOf(anchor: PopupAnchor | null | undefined): Element | null {
  const target = known(anchor);
  if (target instanceof Element) return target;
  if (!(target instanceof Range)) return null;
  const { commonAncestorContainer: around } = target;
  return around instanceof Element ? around : around.parentElement;
}

/** The place in the window. An element out of the page and a text that is gone have none. */
export function boxOf(anchor: PopupAnchor | null | undefined): Box | null {
  const target = known(anchor);
  if (!target) return null;
  if (target instanceof Element || target instanceof Range) {
    const { left, top, right, bottom } = target.getBoundingClientRect();
    return right > left || bottom > top ? { left, top, right, bottom } : null;
  }
  const { x, y, width = 0, height = 0 } = target;
  return { left: x, top: y, right: x + width, bottom: y + height };
}

/** The part of it that the user sees: in the window, and in each list around it that scrolls. */
export function seenBox(anchor: PopupAnchor | null | undefined): Box | null {
  const box = boxOf(anchor);
  if (!box) return null;
  const point = box.left === box.right && box.top === box.bottom;
  const { clientWidth, clientHeight } = document.documentElement;
  cut(box, { left: 0, top: 0, right: clientWidth, bottom: clientHeight });
  let part = elementOf(anchor);
  while (part && part !== document.body && getComputedStyle(part).position !== 'fixed') {
    part = part.parentElement;
    if (part && part !== document.body && getComputedStyle(part).overflow !== 'visible')
      cut(box, part.getBoundingClientRect());
  }
  const [width, height] = [box.right - box.left, box.bottom - box.top];
  return point ? (width === 0 && height === 0 ? box : null) : width > 0 && height > 0 ? box : null;
}

function cut(box: Box, by: Box): void {
  box.left = Math.max(box.left, by.left);
  box.top = Math.max(box.top, by.top);
  box.right = Math.min(box.right, by.right);
  box.bottom = Math.min(box.bottom, by.bottom);
}
