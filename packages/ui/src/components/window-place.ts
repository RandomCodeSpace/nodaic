// Where a window stands: beside a control, or below the finger that pulls it. For the keyboard, see `keyboard.ts`, and for a
// reader, see `reader-place.ts`.

import { elementOf, seenBox, type Box, type PopupAnchor } from './anchor.ts';
import { clearShade, shadeOf } from './shades.ts';

/** The distance to the anchor, and the least space to the limits */
export interface Distances {
  gap: number;
  space: number;
  /** Below, or above. Without it, the side with room. */
  down?: boolean;
}

/** The same limit as in `dialog.css`. */
export function onPhone(): boolean {
  return matchMedia('(width < 40rem)').matches;
}

/** Runs `update` now and after each change of the window. */
function onChange(update: (event?: Event) => void): () => void {
  update();
  const view = window.visualViewport;
  window.addEventListener('scroll', update, { capture: true, passive: true });
  window.addEventListener('resize', update);
  view?.addEventListener('resize', update);
  view?.addEventListener('scroll', update);
  return () => {
    window.removeEventListener('scroll', update, { capture: true });
    window.removeEventListener('resize', update);
    view?.removeEventListener('resize', update);
    view?.removeEventListener('scroll', update);
  };
}

export function setPixels(element: HTMLElement, name: string, value: number | null): void {
  if (value === null) element.style.removeProperty(name);
  else element.style.setProperty(name, `${String(Math.round(value))}px`);
}

/**
 * Puts a question below or above its control. On a phone, or if the user cannot see the control, the window has its normal
 * place. `tell` says which one it is.
 */
export function standBeside(
  popup: HTMLElement,
  anchor: PopupAnchor | null | undefined,
  tell?: (beside: boolean) => void,
): () => void {
  const control = elementOf(anchor);
  const holder = control?.closest('.nd-modal');
  return follow(popup, [control, holder], (event) => {
    if (event?.target instanceof Node && popup.contains(event.target)) return;
    const box = onPhone() ? null : seenBox(anchor);
    mark(popup, box ? 'question' : null, box !== null);
    tell?.(box !== null);
    if (!box) return;
    setPixels(popup, '--nd-beside-width', holder ? holder.getBoundingClientRect().width - 16 : null);
    const limits = limitsOf(holder, popup.offsetWidth, popup.offsetHeight);
    putAt(popup, control, box, limits, { gap: 6, space: 8 });
  });
}

/** Below or above a box, at the side with room, and all of it between the limits. */
export function putAt(
  popup: HTMLElement,
  control: Element | null,
  box: Box,
  limits: Box,
  { gap, space, down: wanted }: Distances,
): void {
  // Without the movement of the opening.
  const { offsetWidth: width, offsetHeight: height } = popup;
  const below = limits.bottom - box.bottom - gap - space;
  const down = wanted ?? (below >= height || below >= box.top - limits.top - gap - space);
  // In the end half, the ends are level, so the window never points away from the page or from its window.
  const from = (box.left + box.right - limits.left - limits.right) / 2;
  const left = from > 0.5 || (from > -0.5 && isRtl(control ?? popup)) ? box.right - width : box.left;
  const top = down ? box.bottom + gap : box.top - gap - height;
  setPixels(popup, '--nd-left', inside(left, width, limits.left + space, limits.right - space));
  setPixels(popup, '--nd-top', inside(top, height, limits.top + space, limits.bottom - space));
}

/** Says for the styles where the window stands, and if it leaves the page as bright as it is. */
export function mark(popup: HTMLElement, as: 'question' | 'reader' | null, clear: boolean): void {
  const dim = shadeOf(popup);
  for (const element of [popup, dim])
    if (as) element?.setAttribute('data-beside', as);
    else element?.removeAttribute('data-beside');
  if (dim) clearShade(dim, clear);
}

/** Runs `update` now, and after each change of the page and of the sizes of these parts. */
export function follow(
  popup: HTMLElement,
  parts: readonly (Element | null | undefined)[],
  update: (event?: Event) => void,
): () => void {
  const stop = onChange(update);
  const size = new ResizeObserver(() => update());
  for (const part of [popup, ...parts]) if (part) size.observe(part);
  // A window that opens at the same time is a little smaller until its end.
  const settled = ({ target }: Event): void => {
    if (parts.some((part) => part === target)) update();
  };
  document.addEventListener('transitionend', settled);
  return () => {
    stop();
    size.disconnect();
    document.removeEventListener('transitionend', settled);
  };
}

export function isRtl(element: Element): boolean {
  return getComputedStyle(element).direction === 'rtl';
}

export function page(): Box {
  const { clientWidth, clientHeight } = document.documentElement;
  return { left: 0, top: 0, right: clientWidth, bottom: clientHeight };
}

/** Moves a window so that all of it is between two edges. */
export function inside(value: number, size: number, from: number, to: number): number {
  return Math.max(from, Math.min(value, to - size));
}

/** Where a question can stand: in the window that holds its control, or in the page if this window is too small for it. */
function limitsOf(window: Element | null | undefined, width: number, height: number): Box {
  const all = page();
  const holder = window?.getBoundingClientRect();
  if (!holder) return all;
  const wide = holder.width >= width + 16;
  const high = holder.height >= height + 16;
  return {
    left: wide ? Math.max(holder.left, all.left) : all.left,
    right: wide ? Math.min(holder.right, all.right) : all.right,
    top: high ? Math.max(holder.top, all.top) : all.top,
    bottom: high ? Math.min(holder.bottom, all.bottom) : all.bottom,
  };
}

/** How far the user must pull a panel down to close it. */
const far = 80;

/** A panel at the bottom of a phone goes down with the finger. `close` says if the application agrees. */
export function followPull(popup: HTMLElement, close: () => void): () => void {
  let from: number | null = null;
  const down = (event: PointerEvent): void => {
    const { target } = event;
    if (!event.isPrimary || event.button !== 0 || !(target instanceof Element) || !onPhone()) return;
    if (
      !target.closest(`.nd-modal-handle, .nd-modal-title, .nd-window-head`) ||
      target.closest('a, button, input')
    )
      return;
    from = event.clientY;
    popup.setPointerCapture(event.pointerId);
    popup.setAttribute('data-pulled', '');
  };
  const way = (event: PointerEvent): number => Math.max(0, event.clientY - (from ?? event.clientY));
  const move = (event: PointerEvent): void => {
    if (from !== null) setPixels(popup, '--nd-pull', way(event));
  };
  const back = (): void => {
    from = null;
    popup.removeAttribute('data-pulled');
    // A panel that closes goes on from here.
    requestAnimationFrame(() => {
      if (!popup.hasAttribute('data-closed')) setPixels(popup, '--nd-pull', null);
    });
  };
  const up = (event: PointerEvent): void => {
    if (from === null) return;
    const wide = way(event) >= far;
    back();
    if (wide) close();
  };
  popup.addEventListener('pointerdown', down);
  popup.addEventListener('pointermove', move);
  popup.addEventListener('pointerup', up);
  popup.addEventListener('pointercancel', back);
  return () => {
    popup.removeEventListener('pointerdown', down);
    popup.removeEventListener('pointermove', move);
    popup.removeEventListener('pointerup', up);
    popup.removeEventListener('pointercancel', back);
  };
}
