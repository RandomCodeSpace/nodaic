// Where a window stands: beside a control, above the keyboard of a phone, or below the finger that pulls it.

import { elementOf, seenBox, type Box, type PopupAnchor } from './anchor.ts';

const gap = 6;
const edge = 8;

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

/** The keyboard of a phone covers the page, and only the visual part of the window gets smaller. */
export function standOnKeyboard(popup: HTMLElement): () => void {
  return onChange((event) => {
    const view = window.visualViewport;
    if (!view || (event?.type === 'scroll' && event.target !== view)) return;
    const below = document.documentElement.clientHeight - view.offsetTop - view.height;
    // A user who makes the page larger with two fingers also sees only a part of it.
    const covered = view.scale < 1.05 && below > 60;
    setPixels(popup, '--nd-keyboard', covered ? below : null);
    setPixels(popup, '--nd-room', covered ? view.height : null);
  });
}

/**
 * Puts a window beside what opened it: a question below or above its control, and a reader at the side of its row. On a
 * phone, or if the user cannot see the control, the window has its normal place.
 */
export function standBeside(
  popup: HTMLElement,
  anchor: PopupAnchor | null | undefined,
  as: 'question' | 'reader',
): () => void {
  let control = elementOf(anchor);
  // A press on a row comes from its button, but the complete row stays bright. It is a template text, because a window
  // does not need the styles of a row, and the build looks for the names in the normal texts.
  if (control && as === 'reader') control = control.closest(`.nd-row`) ?? control;
  const dim = popup.parentElement?.querySelector<HTMLElement>(':scope > .nd-backdrop');
  const update = (event?: Event): void => {
    if (event?.target instanceof Node && popup.contains(event.target)) return;
    const box = onPhone() ? null : seenBox(control && !(anchor instanceof Range) ? control : anchor);
    for (const element of [popup, dim])
      if (box) element?.setAttribute('data-beside', as);
      else element?.removeAttribute('data-beside');
    if (dim) dim.style.clipPath = box && control && as === 'reader' ? hole(box, control) : '';
    if (!box) return;
    // Without the movement of the opening.
    const { offsetWidth: width, offsetHeight: height } = popup;
    const { clientWidth, clientHeight } = document.documentElement;
    const rtl = getComputedStyle(control ?? popup).direction === 'rtl';
    let { top } = box;
    let left = rtl ? box.right - width : box.left;
    if (as === 'question') {
      const below = clientHeight - box.bottom - gap - edge;
      top = below >= height || below >= box.top - gap - edge ? box.bottom + gap : box.top - gap - height;
    } else {
      const after = clientWidth - box.right - gap - edge >= width;
      const before = box.left - gap - edge >= width;
      // Without room at a side, it covers the end of the row.
      const right = after && before ? !rtl : after || (!before && !rtl);
      left = right ? (after ? box.right + gap : clientWidth) : before ? box.left - gap - width : 0;
    }
    setPixels(popup, '--nd-left', inside(left, width, clientWidth));
    setPixels(popup, '--nd-top', inside(top, height, clientHeight));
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

/** Moves a window so that all of it is in view. */
function inside(value: number, size: number, all: number): number {
  return Math.max(edge, Math.min(value, all - size - edge));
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
    if (!target.closest('.nd-modal-handle, .nd-modal-title') || target.closest('a, button, input')) return;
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
