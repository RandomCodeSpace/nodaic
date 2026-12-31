// One set of listeners for all menus of a page. A closed menu is only an attribute of its button and one entry here,
// because a long list can have a menu and a context menu in each row. Here is only what opens a menu. The rest loads later:
// `menu-control.ts` has the listeners of an open menu.

import { flushSync } from 'react-dom';
import { areaAttribute, buttonAttribute, openAttribute } from './menu-attributes.ts';
import { menuCode } from './menu-code.ts';
import type { OpenReason } from './popup.ts';
import { guardPress, isGuarded, swallow, watchPresses } from './press-guard.ts';
import { onPage } from './page-events.ts';
import { onSomethingElse } from './something-else.ts';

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

interface Entry {
  change: Change;
  /** Says at the control that the code of the menu did not load. Null takes the words away. */
  sayLost: (control: Element | null) => void;
}

const menus = new Map<string, Entry>();
let listens = false;
export const layers: Layer[] = [];

export function addMenu(name: string, change: Change, sayLost: Entry['sayLost']): () => void {
  const entry = { change, sayLost };
  menus.set(name, entry);
  listen();
  return () => {
    if (menus.get(name) !== entry) return;
    menus.delete(name);
    // Each drawing adds it again in the same step. If not, its page is hidden or gone, and it must not open at the return.
    queueMicrotask(() => {
      if (wish && !menus.has(name) && nameOf(wish) === name) forget();
    });
  };
}

/** A finger or a pen made the last press. Not each browser says it in its event for the menu. */
let byFinger = false;
/** The button that the mouse pressed. Its click is a part of the same press. */
let pressed: Element | null = null;
/**
 * The press that opened a menu. The user can go to an item without letting go. For a finger, `under` is the item that lay
 * under it when the menu came, or null.
 */
export const press: { drag: (Point & { time: number; under?: Element | null }) | null } = { drag: null };
/** A key opened a context menu, and the browser also sends its own event. */
let keyed = -Infinity;
let hold: ReturnType<typeof setTimeout> | undefined;

export function elementOf(target: EventTarget | null): Element | null {
  return target instanceof Element ? target : null;
}

export function controlOf(target: EventTarget | null, attribute: string): Element | null {
  const control = elementOf(target)?.closest(`[${attribute}]`) ?? null;
  return control?.matches(':disabled, [aria-disabled="true"]') ? null : control;
}

export function layerOf(target: EventTarget | null): Layer | undefined {
  return target instanceof Node ? layers.findLast((layer) => layer.list.contains(target)) : undefined;
}

export function itemOf(target: EventTarget | null): HTMLElement | null {
  return elementOf(target)?.closest<HTMLElement>('.nd-menu-item') ?? null;
}

/**
 * The mouse moves the focus. The press on the button of a menu does not reach the browser, so after a letter in a text it
 * would still show the line for the keyboard, here and at the next place that an application gives the focus to.
 */
export const byPointer: FocusOptions = { preventScroll: true, focusVisible: false };

/** The list around the button can draw its rows again while the menu is open, or while its code loads. */
export function present(element: Element | null): Element | null {
  if (!element || element.isConnected) return element;
  for (const attribute of [buttonAttribute, areaAttribute]) {
    const value = element.getAttribute(attribute);
    // Without its button, the area of the same row is there.
    if (value !== null) return find(attribute, value) ?? find(areaAttribute, value);
  }
  return null;
}

export function find(attribute: string, value: string): Element | null {
  return document.querySelector(`[${attribute}="${CSS.escape(value)}"]`);
}

// The opening

interface Wish {
  control: Element;
  attribute: string;
  opening: Pick<Opening, 'start' | 'point' | 'back'>;
}

/** The menu that opens when its code is here. A person wants only the last one, and only if they do nothing else. */
let wish: Wish | null = null;
let endWait: (() => void) | undefined;
let markSoon: ReturnType<typeof setTimeout> | undefined;
let isMarked = false;
/** Where the area was at the press. */
let place: DOMRect | undefined;
/** A control says that the code did not load. */
let hasWords = false;

function open(next: Wish): void {
  if (hasWords) menus.get(nameOf(next))?.sayLost(null);
  hasWords = false;
  if (menuCode.now()) {
    show(next);
    return;
  }
  forget();
  wish = next;
  place = next.opening.point && next.control.getBoundingClientRect();
  endWait = onSomethingElse(forget);
  // A mark for a shorter time would only flash.
  markSoon = setTimeout(mark, 300);
  void showLater();
}

/** The control looks as with its open menu. */
function mark(): void {
  if (!wish || wish.control.hasAttribute(markOf(wish))) return;
  isMarked = true;
  wish.control.setAttribute(markOf(wish), 'true');
}

function markOf({ attribute }: Wish): string {
  return attribute === areaAttribute ? openAttribute : 'aria-busy';
}

function forget(): void {
  endWait?.();
  clearTimeout(markSoon);
  if (wish && isMarked) wish.control.removeAttribute(markOf(wish));
  isMarked = false;
  wish = null;
}

async function showLater(): Promise<void> {
  const code = await menuCode.load();
  const last = wish;
  if (!last) return;
  forget();
  const control = present(last.control);
  if (!control || controlOf(control, last.attribute) !== control || hasMoved(control)) return;
  if (code) {
    show({ ...last, control });
    return;
  }
  // For example without a network. The next press tries it again.
  hasWords = true;
  menus.get(nameOf(last))?.sayLost(control);
}

/**
 * The list scrolled, or new rows came. A different row can be at the place of the press now, and a menu there would still be for
 * the first one.
 */
function hasMoved(area: Element): boolean {
  if (!place) return false;
  const { left, top } = area.getBoundingClientRect();
  return Math.hypot(left - place.left, top - place.top) > 4;
}

/** The name of the menu. The attribute of a control has it before the key for the items. */
function nameOf({ control, attribute }: Pick<Wish, 'control' | 'attribute'>): string {
  return control.getAttribute(attribute)?.split(' ')[0] ?? '';
}

function show(next: Wish): void {
  const { control, attribute, opening } = next;
  const [, ...key] = (control.getAttribute(attribute) ?? '').split(' ');
  flushSync(() =>
    menus
      .get(nameOf(next))
      ?.change({ control, area: attribute === areaAttribute, ...opening, key: key.join(' ') }, 'press'),
  );
  const { drag } = press;
  if (!drag) return;
  // The time of the press counts from the moment when a person sees the menu.
  drag.time = performance.now();
  // The menu came while the finger is down. An item can lie under it, for example in a low window. This finger must not run
  // that item when it goes up: only a clear way to a different one, or a new press, does.
  if (drag.under !== undefined) drag.under = itemOf(document.elementFromPoint(drag.x, drag.y));
}

/** A press on the button of a menu. */
function toggle(control: Element, start: Opening['start']): void {
  const layer = layers.find((one) => one.control === control && !one.parent);
  if (layer) menuCode.now()?.close(layer, 'press');
  else open({ control, attribute: buttonAttribute, opening: { start, back: control } });
}

function openArea(area: Element, point: Point | undefined): void {
  const { activeElement } = document;
  const back = activeElement === null || activeElement === document.body ? area : activeElement;
  open({
    control: area,
    attribute: areaAttribute,
    opening: { point, start: point ? 'list' : 'first', back },
  });
}

/** It hears an event before the page, or with `end` as the last one. */
function hear<Type extends keyof WindowEventMap>(
  type: Type,
  run: (event: WindowEventMap[Type]) => void,
  turn: 'first' | 'end' = 'first',
): void {
  onPage(type, run, turn);
}

function listen(): void {
  if (listens) return;
  listens = true;
  watchPresses();
  loadEarly();

  hear('pointerdown', (event) => {
    pressed = null;
    press.drag = null;
    clearTimeout(hold);
    byFinger = event.pointerType !== 'mouse';
    if (byFinger) waitForHold(event);
  });
  // With `mousedown` and not with `click`, the menu is there while the button of the mouse is still down.
  hear('mousedown', (event) => {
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
    press.drag = { x: event.clientX, y: event.clientY, time: performance.now() };
    toggle(control, 'list');
  });
  hear('pointerup', () => {
    clearTimeout(hold);
    // The menu comes after the end of this press.
    if (layers.length === 0) press.drag = null;
  });
  hear('click', (event) => {
    if (swallow(event)) return;
    const control = controlOf(event.target, buttonAttribute);
    // A press with a key or from a screen reader has no `mousedown`.
    if (control && control !== pressed) toggle(control, event.detail === 0 ? 'first' : 'list');
    pressed = null;
  });
  hear('contextmenu', (event) => {
    clearTimeout(hold);
    const byKey = performance.now() - keyed < 500;
    if (byKey || layerOf(event.target) || isGuarded()) {
      event.preventDefault();
      return;
    }
    const area = controlOf(event.target, areaAttribute);
    // The menu of the browser can paste.
    if (!area || isField(event.target) || isLost()) return;
    event.preventDefault();
    const point = { x: event.clientX, y: event.clientY };
    guardPress(byFinger);
    startDrag(point, byFinger);
    openArea(area, point);
  });
  hear('keydown', () => {
    pressed = null;
  });
  // The last listener of the page, so a list that uses the arrow keys itself has them.
  hear(
    'keydown',
    (event) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
        const row = rowWithFocus(event.target);
        const area = controlOf(row, areaAttribute);
        if (!area || isField(event.target) || isLost()) return;
        event.preventDefault();
        keyed = performance.now();
        openArea(area, undefined);
      } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !event.shiftKey) {
        const control = elementOf(event.target);
        if (!control?.hasAttribute(buttonAttribute) || controlOf(control, buttonAttribute) !== control)
          return;
        event.preventDefault();
        const start = event.key === 'ArrowDown' ? 'first' : 'last';
        open({ control, attribute: buttonAttribute, opening: { start, back: control } });
      }
    },
    'end',
  );
}

/** The code comes before the first press: when a person is near to a menu, or when the page has nothing to do. */
function loadEarly(): void {
  const load = async (): Promise<void> => {
    if (await menuCode.load()) for (const end of ends) end();
  };
  const near = ({ target }: Event): void => {
    if (elementOf(target)?.closest(`[${buttonAttribute}], [${areaAttribute}]`)) void load();
  };
  const ends = [onPage('pointerover', near), onPage('focusin', near)];
  const later = (): void => {
    // Safari does not say when it has time.
    if (typeof requestIdleCallback === 'function') requestIdleCallback(() => void load());
    else setTimeout(() => void load(), 1000);
  };
  // What the first picture needs loads first.
  if (document.readyState === 'complete') later();
  else window.addEventListener('load', later, { once: true });
}

/** Then a right click shows the menu of the browser, and the next one can have the menu of the area again. */
function isLost(): boolean {
  if (menuCode.now() || !menuCode.isLost()) return false;
  void menuCode.load();
  return true;
}

function startDrag({ x, y }: Point, isFinger: boolean): void {
  press.drag = { x, y, time: performance.now(), ...(isFinger ? { under: null } : undefined) };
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

/** The finger selects a text in it. That is stronger, and has a menu of its own. */
function hasSelection(area: Element): boolean {
  const selection = getSelection();
  return selection?.isCollapsed === false && selection.containsNode(area, true);
}

/** A finger or a pen that stays opens the context menu. Not each browser of a phone sends an event for it. */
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
    if (isLost() || hasSelection(area)) return;
    // The finger comes up over the row, and this is no press of the row.
    guardPress(true);
    startDrag(now, true);
    openArea(area, { x, y });
  }, 500);
}
