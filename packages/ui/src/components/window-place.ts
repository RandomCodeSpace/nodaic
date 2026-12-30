// Where a window stands: beside a control, or below the finger that pulls it. For the keyboard, see `keyboard.ts`.

import { elementOf, seenBox, type Box, type PopupAnchor } from './anchor.ts';

const gap = 6;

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

function setPixels(element: HTMLElement, name: string, value: number | null): void {
  if (value === null) element.style.removeProperty(name);
  else element.style.setProperty(name, `${String(Math.round(value))}px`);
}

/** A reader is never lower than this, also if there is less room beside its anchor. */
const leastReader = 352;

/**
 * Puts a window below or above what opened it, at the side with room. On a phone, or if the user cannot see the anchor,
 * the window has its normal place. `tell` says which one it is. With `bright`, the shade does not cover the anchor.
 */
export function standBeside(
  popup: HTMLElement,
  anchor: PopupAnchor | null | undefined,
  as: 'question' | 'reader',
  { tell, bright = false }: { tell?: (beside: boolean) => void; bright?: boolean } = {},
): () => void {
  let control = elementOf(anchor);
  // A press on a row comes from its button, but the complete row is the anchor. It is a template text, because a window
  // does not need the styles of a row, and the build looks for the names in the normal texts.
  if (control && as === 'reader') control = control.closest(`.nd-row`) ?? control;
  const dim = popup.parentElement?.querySelector<HTMLElement>(':scope > .nd-backdrop');
  const update = (event?: Event): void => {
    if (event?.target instanceof Node && popup.contains(event.target)) return;
    const box = onPhone() ? null : seenBox(control && !(anchor instanceof Range) ? control : anchor);
    for (const element of [popup, dim])
      if (box) element?.setAttribute('data-beside', as);
      else element?.removeAttribute('data-beside');
    if (dim) dim.style.clipPath = box && control && bright ? hole(box, control) : '';
    tell?.(box !== null);
    // The natural height
    setPixels(popup, '--nd-beside-room', null);
    if (!box) return;
    // Without the movement of the opening.
    const { offsetWidth: width } = popup;
    let { offsetHeight: height } = popup;
    const { clientWidth, clientHeight } = document.documentElement;
    const all = { left: 0, top: 0, right: clientWidth, bottom: clientHeight };
    const reads = as === 'reader';
    const limits = reads ? all : limitsOf(control, all, width, height);
    const space = reads ? 16 : 8;
    const below = limits.bottom - box.bottom - gap - space;
    const above = box.top - limits.top - gap - space;
    const down = below >= height || below >= above;
    if (reads) {
      const room = Math.max(down ? below : above, leastReader);
      setPixels(popup, '--nd-beside-room', room);
      height = Math.min(height, Math.round(room));
    }
    // In the end half, the ends are level, so the window never points away from the page or from its window.
    const rtl = getComputedStyle(control ?? popup).direction === 'rtl';
    const from = (box.left + box.right - limits.left - limits.right) / 2;
    const left = from > 0.5 || (rtl && from > -0.5) ? box.right - width : box.left;
    const top = down ? box.bottom + gap : box.top - gap - height;
    setPixels(popup, '--nd-left', inside(left, width, limits.left + space, limits.right - space));
    setPixels(popup, '--nd-top', inside(top, height, limits.top + space, limits.bottom - space));
  };
  const stop = onChange(update);
  const size = new ResizeObserver(() => update());
  size.observe(popup);
  if (control) size.observe(control);
  return () => {
    stop();
    size.disconnect();
  };
}

/** Moves a window so that all of it is between two edges. */
function inside(value: number, size: number, from: number, to: number): number {
  return Math.max(from, Math.min(value, to - size));
}

/** Where a question can stand: in the window that holds its control, or in the page if this window is too small for it. */
function limitsOf(control: Element | null, all: Box, width: number, height: number): Box {
  const holder = control?.closest('.nd-modal')?.getBoundingClientRect();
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

/** The complete window without the row, for a `clip-path`. */
function hole(box: Box, row: Element): string {
  const { clientWidth, clientHeight } = document.documentElement;
  const [x, y] = [Math.round(box.left), Math.round(box.top)];
  const [width, height] = [Math.round(box.right) - x, Math.round(box.bottom) - y];
  const r = Math.min(
    Number.parseFloat(getComputedStyle(row).borderTopLeftRadius) || 0,
    width / 2,
    height / 2,
  );
  const corner = (dx: number, dy: number): string => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
  const [across, down] = [width - 2 * r, height - 2 * r];
  return `path(evenodd, "M0 0H${clientWidth}V${clientHeight}H0ZM${x + r} ${y}h${across}${corner(r, r)}v${down}${corner(-r, r)}h${-across}${corner(-r, -r)}v${-down}${corner(r, -r)}Z")`;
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
      !target.closest('.nd-modal-handle, .nd-modal-title, .nd-modal-head') ||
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
