// The keys, the pointer and the presses while a menu is open. It loads after the first picture: `menu-code.ts`. What opens a
// menu is in `menu-start.ts`.

import { flushSync } from 'react-dom';
import { buttonAttribute } from './menu-attributes.ts';
import {
  byPointer,
  controlOf,
  elementOf,
  itemOf,
  layerOf,
  layers,
  press as presses,
  type Change,
  type Layer,
  type Opening,
  type Point,
} from './menu-start.ts';
import { nativePopupIsOpen } from './native-popup.ts';
import type { OpenReason } from './popup.ts';
import { guardPress, swallow } from './press-guard.ts';
import { hasField } from './tab-stops.ts';

const submenus = new WeakMap<Element, Change>();

export function addSubmenu(row: Element, change: Change): () => void {
  submenus.set(row, change);
  return () => {
    submenus.delete(row);
  };
}

export function addLayer(layer: Layer): () => void {
  if (layers.length === 0) listenWhileOpen(true);
  layers.push(layer);
  return () => {
    layers.splice(layers.indexOf(layer), 1);
    if (layers.length === 0) listenWhileOpen(false);
  };
}

/** The key that the menu used last. The rest of this press of the key is not for the page. */
let held: string | null = null;
/** True while an action of an item runs that moves the focus itself. */
let focusMoves = false;

export function actionMovesFocus(): boolean {
  return focusMoves;
}

function firstOf(layer: Layer): Layer {
  return layer.parent ? firstOf(layer.parent) : layer;
}

/** The focus is in this list, or in a submenu of it. */
export function hasFocus(layer: Layer): boolean {
  let one = layerOf(document.activeElement) ?? null;
  while (one && one !== layer) one = one.parent;
  return one !== null;
}

/** The submenu that is open from this list. */
function submenuOf(layer: Layer | undefined): Layer | undefined {
  return layer && layers.find(({ parent }) => parent === layer);
}

/** Closes a list and all lists that are open from it, the last one first. */
export function close(layer: Layer, reason: OpenReason): void {
  const submenu = submenuOf(layer);
  if (submenu) close(submenu, reason);
  // The list must be out of the page before the next step.
  flushSync(() => layer.change(null, reason));
}

/** Closes the complete menu, also from a submenu. */
export function closeAll(layer: Layer | null, reason: OpenReason): void {
  if (layer) close(firstOf(layer), reason);
}

/** Closes the complete menu, and then runs the action of an item. */
export function leave(layer: Layer | null, action: (() => void) | undefined, movesFocus = false): void {
  focusMoves = movesFocus;
  try {
    closeAll(layer, 'item');
  } finally {
    focusMoves = false;
  }
  action?.();
}

// While a menu is open

function listenWhileOpen(on: boolean): void {
  const change = on ? window.addEventListener : window.removeEventListener;
  const set = (type: string, run: (event: never) => void, passive = false): void => {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the name gives the type of the event
    change.call(window, type, run as EventListener, { capture: true, passive });
  };
  set('pointerdown', press);
  set('pointermove', hover, true);
  set('pointerup', release);
  set('keydown', useKey);
  set('wheel', keepPage);
  set('touchmove', keepPage);
  if (!on) {
    clearTimeout(soon);
    hovered = null;
    typedAt = -Infinity;
  }
}

/** The keys that come after the last one, up to its end. */
function endKey(event: KeyboardEvent): void {
  if (event.key !== held || (event.type === 'keydown' && !event.repeat)) {
    if (event.type === 'keydown') stopHeld();
    return;
  }
  if (event.type === 'keyup') stopHeld();
  // An open menu uses the repeated key itself.
  else if (layers.length > 0) return;
  event.preventDefault();
  event.stopPropagation();
}

function stopHeld(): void {
  held = null;
  window.removeEventListener('keydown', endKey, true);
  window.removeEventListener('keyup', endKey, true);
}

function press(event: PointerEvent): void {
  const { target } = event;
  const layer = layers.at(-1);
  if (!layer) return;
  const first = firstOf(layer);
  const inside = layerOf(target);
  if (inside && firstOf(inside) === first) return;
  const button = controlOf(target, buttonAttribute);
  // The button closes its menu itself.
  if (button && button === first.control) return;
  // Something that a control in the menu opened above it
  const above = elementOf(target)?.closest('.nd-positioner, dialog, [role=dialog]');
  if (above && first.control && !above.contains(first.control)) return;
  // A right click and the button of a different menu do their work at once. All other presses only close the menu.
  if (event.button === 0 && !button) {
    guardPress(true);
    swallow(event);
  }
  close(first, 'outside');
}

/** The user went from the button to an item, and let go there. */
function release(event: PointerEvent): void {
  const from = presses.drag;
  presses.drag = null;
  if (!from || performance.now() - from.time < 300) return;
  // A finger is never still, and it covers what is under it. So it must go as far as to a different item.
  const isFinger = from.under !== undefined;
  if (Math.hypot(event.clientX - from.x, event.clientY - from.y) <= (isFinger ? 24 : 8)) return;
  const target = document.elementFromPoint(event.clientX, event.clientY);
  const layer = layerOf(target) ?? layers.at(-1);
  if (!layer) return;
  const item = itemOf(target);
  if (isFinger && item !== null && item === from.under) return;
  if (layerOf(target)) {
    // The rest of the press that opened the menu is for nobody, but this one is for the item.
    guardPress(false);
    item?.click();
    guardPress(isFinger);
  } else if (!firstOf(layer).control?.contains(target)) close(firstOf(layer), 'outside');
}

/** The page below does not scroll. */
function keepPage(event: WheelEvent | TouchEvent): void {
  const list = layerOf(event.target)?.list;
  if ((!list || list.scrollHeight <= list.clientHeight) && event.cancelable) event.preventDefault();
}

// The pointer

let hovered: Element | null = null;
let soon: ReturnType<typeof setTimeout> | undefined;
/** The last place of the pointer on the row of the open submenu. */
let from: Point = { x: 0, y: 0 };

function hover(event: PointerEvent): void {
  if (event.pointerType === 'touch' || (event.buttons !== 0 && !presses.drag)) return;
  const layer = layerOf(event.target);
  const item = layer ? itemOf(event.target) : null;
  const now = { x: event.clientX, y: event.clientY };
  const submenu = submenuOf(layer);
  if (!submenu || item === submenu.control) from = now;
  else if (isOnTheWay(submenu.list, now)) {
    clearTimeout(soon);
    soon = setTimeout(() => goTo(layer, item), 200);
    return;
  }
  goTo(layer, item);
}

/** The pointer goes to the submenu across other items. It is in the triangle between its start and the submenu. */
function isOnTheWay(list: HTMLElement, now: Point): boolean {
  const { left, right, top, bottom } = list.getBoundingClientRect();
  const toRight = left >= from.x;
  if (!toRight && right > from.x) return false;
  const width = toRight ? left - from.x : from.x - right;
  const part = (toRight ? now.x - from.x : from.x - now.x) / Math.max(width, 1);
  if (part <= 0 || part > 1) return false;
  return now.y >= from.y + (top - from.y) * part - 4 && now.y <= from.y + (bottom - from.y) * part + 4;
}

function goTo(layer: Layer | undefined, item: HTMLElement | null): void {
  const { activeElement } = document;
  const place = item ?? layer?.list ?? null;
  // The keys can move the highlight away from the pointer. The next movement of the pointer takes it back.
  if (hovered === place && !(item && activeElement !== item && layer?.list.contains(activeElement))) return;
  hovered = place;
  clearTimeout(soon);
  if (!layer) {
    // The highlight goes away with the pointer, but a submenu keeps its row.
    const last = layers.at(-1);
    if (last && itemOf(activeElement)) last.list.focus(byPointer);
    return;
  }
  const submenu = submenuOf(layer);
  if (submenu && item && item !== submenu.control) close(submenu, 'hover');
  if (item) item.focus(byPointer);
  else if (itemOf(activeElement)) layer.list.focus(byPointer);
  // In a sheet, a submenu takes the place of the list. It must not come below a pen or a mouse before the press.
  if (item && item !== submenu?.control && submenus.has(item) && !item.closest('.nd-menu-sheet'))
    soon = setTimeout(() => openSubmenu(item, 'nothing', 'hover'), 100);
}

// The keys

export function openSubmenu(row: Element, start: Opening['start'], reason: OpenReason): void {
  if (row.getAttribute('aria-disabled') === 'true') return;
  const layer = layers.find(({ control }) => control === row);
  if (layer) {
    if (start === 'first') stopsOf(layer.list)[0]?.focus();
    return;
  }
  flushSync(() => submenus.get(row)?.({ control: row, area: false, key: '', start, back: row }, reason));
}

/** A press on the row of a submenu. The mouse opened it already, so a press does not close it. */
export function toggleSubmenu(row: Element, start: Opening['start'], byTouch: boolean): void {
  const layer = layers.find(({ control }) => control === row);
  if (layer && byTouch) close(layer, 'press');
  else openSubmenu(row, start, 'press');
}

const inContent =
  ':is(input, select, textarea, button, a[href], [tabindex]):not(:disabled, [type=hidden], [tabindex="-1"])';

function isRadio(stop: HTMLElement): stop is HTMLInputElement {
  return stop instanceof HTMLInputElement && stop.type === 'radio';
}

/** All places in a list that the arrow keys go to. */
export function stopsOf(list: HTMLElement): HTMLElement[] {
  const all = [...list.querySelectorAll<HTMLElement>(`.nd-menu-item, .nd-menu-content ${inContent}`)];
  return all.filter((stop) => {
    if (stop.getClientRects().length === 0) return false;
    if (!isRadio(stop)) return true;
    // Radio buttons are one place: the one with the focus, or the chosen one, or the first one.
    const group = all.filter((one) => isRadio(one) && one.name === stop.name);
    const present =
      group.find((one) => one === document.activeElement) ??
      group.find((one) => one.matches(':checked')) ??
      group[0];
    return stop === present;
  });
}

/** The highlight goes to a stop. */
export function goToStop(
  list: HTMLElement,
  stop: HTMLElement | undefined,
  how: FocusOptions = { preventScroll: true },
): void {
  if (!stop) return;
  stop.focus(how);
  // The title above the first item must show too.
  if (stop === stopsOf(list)[0]) list.scrollTop = 0;
  else stop.scrollIntoView({ block: 'nearest' });
}

let typed = '';
let typedAt = -Infinity;

function useKey(event: KeyboardEvent): void {
  // The keys are for the open list of a `Select` in the menu.
  if (nativePopupIsOpen(event.target)) return;
  const { activeElement } = document;
  const nowhere = activeElement === null || activeElement === document.body;
  // The buttons in the head of a sheet keep their keys.
  const inHead = event.key === 'Escape' && activeElement?.closest('.nd-menu-sheet');
  const layer = layerOf(activeElement) ?? (nowhere || inHead ? layers.at(-1) : undefined);
  if (!layer || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
  if (!runKey(event, layer, itemOf(activeElement))) return;
  // `Tab` moves on from the button.
  if (event.key !== 'Tab') event.preventDefault();
  event.stopPropagation();
  stopHeld();
  held = event.key;
  window.addEventListener('keydown', endKey, true);
  window.addEventListener('keyup', endKey, true);
}

/** The result is false if the menu does not use this key. */
function runKey(event: KeyboardEvent, layer: Layer, item: HTMLElement | null): boolean {
  const { key } = event;
  const { list } = layer;
  const stops = stopsOf(list);
  const now = stops.findIndex((stop) => stop === document.activeElement);
  // A control in the menu keeps its own keys.
  const inControl = now >= 0 && !item;
  const [forward, backward] =
    getComputedStyle(list).direction === 'rtl' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
  const last = stops.length - 1;
  switch (key) {
    case 'Escape':
      close(layers.at(-1) ?? layer, 'escape');
      return true;
    case 'Tab':
      if (hasField(list)) {
        // A person goes from one field to the next. With a closing, the filter of a table was away after its first field.
        event.preventDefault();
        const next = event.shiftKey ? (now <= 0 ? last : now - 1) : now >= last ? 0 : now + 1;
        goToStop(list, stops[next]);
      } else closeByTab(firstOf(layer));
      return true;
    case 'ArrowDown':
      goToStop(list, stops[now >= last ? 0 : now + 1]);
      return true;
    case 'ArrowUp':
      goToStop(list, stops[now <= 0 ? last : now - 1]);
      return true;
    default:
  }
  if (inControl) return false;
  if (key === 'Home' || key === 'PageUp') goToStop(list, stops[0]);
  else if (key === 'End' || key === 'PageDown') goToStop(list, stops[last]);
  else if (key === forward) {
    if (item && submenus.has(item)) openSubmenu(item, 'first', 'press');
  } else if (key === backward) {
    if (layer.parent) close(layer, 'press');
  } else if (key === 'Enter' || (key === ' ' && performance.now() - typedAt > 500)) {
    if (!event.repeat) item?.click();
  } else if (key.length === 1) findByText(list, stops, now, key);
  else return false;
  return true;
}

/** `Tab` goes on from the button, also if the application wants the focus at a different place. */
function closeByTab(layer: Layer): void {
  const { list, control } = layer;
  close(layer, 'focus');
  if (!list.isConnected && control instanceof HTMLElement && control.hasAttribute(buttonAttribute))
    control.focus({ preventScroll: true });
}

/** Goes to the next item that starts with the letters that the user typed. */
function findByText(list: HTMLElement, stops: HTMLElement[], now: number, key: string): void {
  const time = performance.now();
  typed = (time - typedAt > 500 ? '' : typed) + key.toLowerCase();
  typedAt = time;
  const first = typed.charAt(0);
  // The same letter again goes to the next item with it.
  const same = typed === first.repeat(typed.length);
  const start = Math.max(now, 0) + (same && now >= 0 ? 1 : 0);
  const order = [...stops.slice(start), ...stops.slice(0, start)];
  const text = same ? first : typed;
  goToStop(
    list,
    order.find((stop) =>
      stop.querySelector('.nd-menu-text')?.textContent.trim().toLowerCase().startsWith(text),
    ),
  );
}
