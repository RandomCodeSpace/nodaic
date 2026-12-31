// All windows and popovers that are open, the newest last. There is one list for the page, so one Escape closes one part,
// and the page waits while a window is open. The listeners are there only while something is open. The names of other parts
// are in template texts, because the build looks for the styles of a part in the normal texts.

import { hold, standAlone } from './alone.ts';
import { isGuarded, swallow } from './press-guard.ts';
import { nothingHasFocus, tabStops } from './tab-stops.ts';

/** Why a person leaves a layer without a control of the layer itself. */
export type Leaving = 'escape' | 'outside' | 'focus' | 'press';

export interface OpenLayer {
  /** It holds the popup, and all that opens from the popup. */
  place: HTMLElement;
  popup: HTMLElement;
  /** The page waits until it closes. */
  modal: boolean;
  /** What opened a popover, or what it stands at. A press on it is not a press outside. */
  control: () => Element | null;
  /** A press on the control closes it. A trigger does this itself. */
  closesOnControl?: boolean;
  /** The result is false if the application refuses it. */
  leave: (reason: Leaving) => boolean;
}

const layers: OpenLayer[] = [];
/** The layers that got the present press. Something of them can be at a different place of the page. */
let pressed = new Set<OpenLayer>();
/** Where the present press started. */
let start: EventTarget | null = null;
/** The number of the present press, and the one in which a layer opened. */
let count = 0;
const opened = new WeakMap<OpenLayer, number>();
let unlock: (() => void) | undefined;
let listens = { keys: false, presses: false };

export function openLayer(layer: OpenLayer): () => void {
  const undo = layer.modal
    ? [
        standAlone(layer.place, document.body),
        ...layers.filter(({ place }) => !place.contains(layer.place)).map(({ popup }) => hold(popup)),
      ]
    : [];
  layers.push(layer);
  opened.set(layer, count);
  update();
  return () => {
    layers.splice(layers.indexOf(layer), 1);
    for (const run of undo) run();
    update();
  };
}

function update(): void {
  const modal = layers.some((layer) => layer.modal);
  if (modal) unlock ??= lockScroll();
  else {
    unlock?.();
    unlock = undefined;
  }
  const next = { keys: layers.length > 0, presses: layers.some((layer) => !layer.modal) };
  if (next.keys !== listens.keys) change(next.keys)('keydown', useKey);
  if (next.presses !== listens.presses) {
    change(next.presses)('pointerdown', press, true);
    change(next.presses)('click', click, true);
  }
  listens = next;
}

function change(on: boolean): typeof window.addEventListener {
  return on ? window.addEventListener : window.removeEventListener;
}

/** The page behind a window does not scroll. The place of its bar stays, so nothing moves. */
function lockScroll(): () => void {
  const { documentElement: html, body } = document;
  const bar = window.innerWidth > html.clientWidth;
  if (bar && !CSS.supports('scrollbar-gutter: stable')) return () => undefined;
  // The page scrolls with the value of `body`, if `html` has none.
  const { style } = getComputedStyle(html).overflowY === 'visible' ? body : html;
  const { overflowX, overflowY } = style;
  const { scrollbarGutter } = html.style;
  if (bar && !getComputedStyle(html).scrollbarGutter.includes('stable'))
    html.style.scrollbarGutter = 'stable';
  style.overflowX = 'hidden';
  style.overflowY = 'hidden';
  return () => {
    html.style.scrollbarGutter = scrollbarGutter;
    style.overflowX = overflowX;
    style.overflowY = overflowY;
  };
}

// The keys

/** Closes the newest layer with Escape. What is open in it, for example a form, can take the key first. */
export function escape(event: KeyboardEvent): boolean {
  const layer = layers.at(-1);
  // With the code 229, the key is for the letters that a person puts together.
  if (
    !layer ||
    event.key !== 'Escape' ||
    event.defaultPrevented ||
    event.isComposing ||
    event.keyCode === 229
  )
    return false;
  event.preventDefault();
  // One press closes one part, also if a person holds the key.
  if (!event.repeat) layer.leave('escape');
  return true;
}

/** The focus is not in the popup, for example on the control of a popover. */
function useKey(event: KeyboardEvent): void {
  if (escape(event)) {
    event.stopImmediatePropagation();
    return;
  }
  const layer = layers.at(-1);
  if (event.key !== 'Tab' || event.defaultPrevented || !layer) return;
  if (layer.modal) {
    if (nothingHasFocus()) layer.popup.focus({ preventScroll: true });
  } else if (layer.control()?.contains(document.activeElement)) {
    // The popover is at the end of the page, but for a person it comes behind its control.
    if (event.shiftKey) layer.leave('focus');
    else {
      event.preventDefault();
      (stopsOf(layer)[0] ?? layer.popup).focus();
    }
  }
}

function stopsOf({ popup }: OpenLayer): HTMLElement[] {
  return tabStops(popup, () => true);
}

function isBehind(element: Element, other: Element): boolean {
  return (other.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

/** Tab goes round in a window. In a popover, it goes on behind its control, as if the popover stood there. */
export function goOn(layer: OpenLayer, event: KeyboardEvent): void {
  const { popup, modal } = layer;
  const { activeElement: active } = document;
  if (event.key !== 'Tab' || event.defaultPrevented || !active || !popup.contains(active)) return;
  const back = event.shiftKey;
  const stops = stopsOf(layer);
  // The browser finds the next one itself.
  if (stops.some((stop) => stop !== active && (back ? isBehind(active, stop) : isBehind(stop, active))))
    return;
  if (modal) {
    event.preventDefault();
    (stops.at(back ? -1 : 0) ?? popup).focus();
    return;
  }
  const control = layer.control();
  if (control instanceof HTMLElement) control.focus({ preventScroll: !back });
  if (control && document.activeElement === control) {
    // Back, it is the next stop. Forward, the browser goes on from it.
    if (back) {
      event.preventDefault();
      return;
    }
  } else if (control) {
    const others = tabStops(
      document,
      (stop) => !layer.place.contains(stop) && isBehind(stop, control) !== back,
    );
    const next = others.at(back ? -1 : 0);
    if (next) {
      event.preventDefault();
      next.focus();
    }
  }
  layer.leave('focus');
}

// The presses outside of a popover

/** A part of the layer got this press, also if it is at a different place of the page. */
export function markPress(layer: OpenLayer): void {
  pressed.add(layer);
}

function press(event: PointerEvent): void {
  pressed = new Set();
  start = event.target;
  count += 1;
  // A finger makes no click on a part of the page that does nothing. After this event, each layer knows if the press is in it.
  if (event.pointerType === 'touch')
    setTimeout(() => {
      if (!isGuarded()) leaveBy(event.target, false);
    });
}

function click(event: MouseEvent): void {
  // This press closed a menu, and does nothing more.
  if (swallow(event)) return;
  // A key and a screen reader make a click without a press of the pointer.
  const isPress = event.detail > 0;
  if (!isPress) pressed = new Set();
  if (!leaveBy(event.target, true, isPress)) return;
  // The application does not get this press, because it would open the popover again.
  event.preventDefault();
  event.stopImmediatePropagation();
}

function isIn(element: Element | null | undefined, target: EventTarget | null): boolean {
  return target instanceof Node && element?.contains(target) === true;
}

/** Closes each popover that is above the pressed part. The result is true if a popover used the press on its anchor. */
function leaveBy(target: EventTarget | null, isClick: boolean, isPress = true): boolean {
  if (target instanceof Element && target.closest(`.nd-toaster`)) return false;
  for (const layer of layers.toReversed()) {
    // The end of the press that opened it does not close it, and also no press that started in it, to select a text.
    if (layer.modal || pressed.has(layer) || isIn(layer.place, target)) return false;
    if (isPress && (opened.get(layer) === count || isIn(layer.place, start))) return false;
    if (isIn(layer.control(), target)) {
      if (!isClick || !layer.closesOnControl || (isPress && !isIn(layer.control(), start))) return false;
      return layer.leave('press');
    }
    layer.leave('outside');
  }
  return false;
}
