// One set of listeners for all menus of a page. A closed menu is only an attribute of its button and one entry here,
// because a long list can have a menu and a context menu in each row. The other listeners are there only while a menu is
// open.

import { flushSync } from 'react-dom';
import { areaAttribute, buttonAttribute } from './menu-attributes.ts';
import type { OpenReason } from './popup.ts';
import { nativePopupIsOpen } from './native-popup.ts';
import { hasField } from './tab-stops.ts';

export interface Point {
  x: number;
  y: number;
}

/** One opening of a menu. */
export interface Opening {
  /** The button, the area or the row of the submenu. It is null if the code of the application opens the menu. */
  control: Element | null;
  /** The place of a context menu. Without it, the list is beside the control. */
  point?: Point | undefined;
  /** It is a context menu. */
  area: boolean;
  /** What the button gave. The items get it. */
  key: string;
  /** What gets the focus. After a press with the mouse it is the list itself. */
  start: 'first' | 'last' | 'list' | 'nothing';
  /** What gets the focus after the closing. */
  back: Element | null;
}

/** Opens a menu, or closes it with null. The result is false if the application refuses it. */
export type Change = (opening: Opening | null, reason: OpenReason) => boolean;

/** An open list. A submenu comes after the list that it belongs to. */
export interface Layer {
  list: HTMLElement;
  control: Element | null;
  /** The list that has the row of this submenu. */
  parent: Layer | null;
  change: Change;
}

const menus = new Map<string, Change>();
const submenus = new WeakMap<Element, Change>();
const pages = new WeakSet<Document>();
const layers: Layer[] = [];

export function addMenu(name: string, change: Change): () => void {
  menus.set(name, change);
  if (!pages.has(document)) listen(document);
  return () => {
    if (menus.get(name) === change) menus.delete(name);
  };
}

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

// What the user does

/** After a press that closed or opened something, the rest of this press does nothing in the page. */
let swallowed = false;
/** A finger or a pen made the last press. Not each browser says it in its event for the menu. */
let byFinger = false;
/** The button that the mouse pressed. Its click is a part of the same press. */
let pressed: Element | null = null;
/**
 * The press that opened a menu. The user can go to an item without letting go. For a finger, `under` is the item that lay
 * under it when the menu came, or null.
 */
let drag: (Point & { time: number; under?: Element | null }) | null = null;
/** The key that the menu used last. The rest of this press of the key is not for the page. */
let held: string | null = null;
/** A key opened a context menu, and the browser also sends its own event. */
let keyed = -Infinity;
let hold: ReturnType<typeof setTimeout> | undefined;
/** True while an action of an item runs that moves the focus itself. */
let focusMoves = false;

export function actionMovesFocus(): boolean {
  return focusMoves;
}

function elementOf(target: EventTarget | null): Element | null {
  return target instanceof Element ? target : null;
}

function controlOf(target: EventTarget | null, attribute: string): Element | null {
  const control = elementOf(target)?.closest(`[${attribute}]`) ?? null;
  return control?.matches(':disabled, [aria-disabled="true"]') ? null : control;
}

function layerOf(target: EventTarget | null): Layer | undefined {
  return target instanceof Node ? layers.findLast((layer) => layer.list.contains(target)) : undefined;
}

function itemOf(target: EventTarget | null): HTMLElement | null {
  return elementOf(target)?.closest<HTMLElement>('.nd-menu-item') ?? null;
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
function close(layer: Layer, reason: OpenReason): void {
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

function open(
  control: Element,
  attribute: string,
  opening: Pick<Opening, 'start' | 'point'> & { back?: Element | null },
): void {
  const [name = '', ...key] = (control.getAttribute(attribute) ?? '').split(' ');
  flushSync(() =>
    menus.get(name)?.(
      { control, area: attribute === areaAttribute, back: control, ...opening, key: key.join(' ') },
      'press',
    ),
  );
}

/** A press on the button of a menu. */
function toggle(control: Element, start: Opening['start']): void {
  const layer = layers.find((one) => one.control === control && !one.parent);
  if (layer) close(layer, 'press');
  else open(control, buttonAttribute, { start });
}

function openArea(area: Element, point: Point | undefined): void {
  const { activeElement } = document;
  const back = activeElement === null || activeElement === document.body ? area : activeElement;
  open(area, areaAttribute, { point, start: point ? 'list' : 'first', back });
}

function listen(page: Document): void {
  pages.add(page);
  const view = page.defaultView ?? window;
  const on = <Type extends keyof WindowEventMap>(
    type: Type,
    run: (event: WindowEventMap[Type]) => void,
    capture = true,
  ): void => view.addEventListener(type, run, { capture });

  on('pointerdown', (event) => {
    swallowed = false;
    pressed = null;
    drag = null;
    clearTimeout(hold);
    byFinger = event.pointerType !== 'mouse';
    if (byFinger) waitForHold(event);
  });
  // With `mousedown` and not with `click`, the menu is there while the button of the mouse is still down.
  on('mousedown', (event) => {
    if (swallow(event) || event.button !== 0 || event.ctrlKey) return;
    const control = controlOf(event.target, buttonAttribute);
    if (!control) {
      // The item has the focus from the pointer, so for the browser this press would change nothing, and the last key would
      // still count. Then a button that gets the focus from the action would show the line for the keyboard.
      if (itemOf(document.activeElement)) layerOf(event.target)?.list.focus(byPointer);
      return;
    }
    // The browser would take the focus out of the list.
    event.preventDefault();
    pressed = control;
    drag = { x: event.clientX, y: event.clientY, time: performance.now() };
    toggle(control, 'list');
  });
  on('pointerup', (event) => {
    clearTimeout(hold);
    swallow(event);
  });
  on('mouseup', swallow);
  on('click', (event) => {
    if (swallow(event)) {
      swallowed = false;
      return;
    }
    const control = controlOf(event.target, buttonAttribute);
    // A press with a key or from a screen reader has no `mousedown`.
    if (control && control !== pressed) toggle(control, event.detail === 0 ? 'first' : 'list');
    pressed = null;
  });
  on('contextmenu', (event) => {
    clearTimeout(hold);
    const byKey = performance.now() - keyed < 500;
    if (byKey || layerOf(event.target) || swallowed) {
      event.preventDefault();
      return;
    }
    const area = controlOf(event.target, areaAttribute);
    // The menu of the browser can paste.
    if (!area || isField(event.target)) return;
    event.preventDefault();
    const point = { x: event.clientX, y: event.clientY };
    swallowed = byFinger;
    drag = { ...point, time: performance.now() };
    openArea(area, point);
    if (swallowed) startFinger(point);
  });
  on('keydown', () => {
    swallowed = false;
    pressed = null;
  });
  // The last listener of the page, so a list that uses the arrow keys itself has them.
  on(
    'keydown',
    (event) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
        const row = rowWithFocus(event.target);
        const area = controlOf(row, areaAttribute);
        if (!area || isField(event.target)) return;
        event.preventDefault();
        keyed = performance.now();
        openArea(area, undefined);
      } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !event.shiftKey) {
        const control = elementOf(event.target);
        if (!control?.hasAttribute(buttonAttribute) || controlOf(control, buttonAttribute) !== control)
          return;
        event.preventDefault();
        open(control, buttonAttribute, { start: event.key === 'ArrowDown' ? 'first' : 'last' });
      }
    },
    false,
  );
}

/** A list can have the focus itself, and only name the row. */
function rowWithFocus(target: EventTarget | null): Element | null {
  const element = elementOf(target);
  const active = element?.getAttribute('aria-activedescendant');
  return (active ? document.getElementById(active) : null) ?? element;
}

function isField(target: EventTarget | null): boolean {
  const field = 'input:not([type=checkbox], [type=radio]), textarea, [contenteditable]';
  return (elementOf(target)?.closest(field) ?? null) !== null;
}

/** Stops the rest of a press that the menu used. */
function swallow(event: Event): boolean {
  if (!swallowed) return false;
  event.preventDefault();
  event.stopPropagation();
  return true;
}

/**
 * The menu came while the finger is down. An item can lie under it, for example in a low window. This finger must not run
 * that item when it goes up: only a clear way to a different one, or a new press, does.
 */
function startFinger(point: Point): void {
  drag = { ...point, time: performance.now(), under: itemOf(document.elementFromPoint(point.x, point.y)) };
}

/** A finger or a pen that stays opens the context menu. */
function waitForHold(event: PointerEvent): void {
  const area = controlOf(event.target, areaAttribute);
  if (!area || isField(event.target)) return;
  const { clientX: x, clientY: y } = event;
  let now = { x, y };
  const stop = new AbortController();
  const end = (): void => {
    clearTimeout(hold);
    stop.abort();
  };
  const options = { capture: true, passive: true, signal: stop.signal };
  window.addEventListener(
    'pointermove',
    (next) => {
      now = { x: next.clientX, y: next.clientY };
      if (Math.hypot(now.x - x, now.y - y) > 10) end();
    },
    options,
  );
  for (const type of ['pointerup', 'pointercancel', 'scroll', 'contextmenu'] as const)
    window.addEventListener(type, end, options);
  hold = setTimeout(() => {
    end();
    // The finger comes up over the row, and this is no press of the row.
    swallowed = true;
    openArea(area, { x, y });
    startFinger(now);
  }, 500);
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
    swallowed = true;
    swallow(event);
  }
  close(first, 'outside');
}

/** The user went from the button to an item, and let go there. */
function release(event: PointerEvent): void {
  const from = drag;
  drag = null;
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
    swallowed = false;
    item?.click();
    swallowed = isFinger;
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
  if (event.pointerType === 'touch' || (event.buttons !== 0 && !drag)) return;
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

/**
 * The mouse moves the focus. The press on the button of a menu does not reach the browser, so after a letter in a text it
 * would still show the line for the keyboard, here and at the next place that an application gives the focus to.
 */
export const byPointer: FocusOptions = { preventScroll: true, focusVisible: false };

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
