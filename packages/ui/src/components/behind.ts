// The parts of the page that wait behind a window. They do not get `inert`: with it, the browser gives each element in them a
// new style, at the opening and at the closing. So `aria-hidden` takes them from a screen reader, the shade of the window
// takes the pointer, and the listeners here keep the focus. They are there only while a part waits.

import { behindAttribute, isBehind } from './off.ts';
import { onPage, onPageAll, stopForAll } from './page-events.ts';
import { goRound, isAfter, nextStop, tabStops } from './tab-stops.ts';

interface Wait {
  /** How many windows are before it. */
  count: number;
  /** What the application said. */
  hidden: string | null;
}

const waiting = new Map<HTMLElement, Wait>();
/** The windows, the newest last. Tab goes round in it. */
const fronts: HTMLElement[] = [];
let ends: (() => void)[] = [];

/**
 * Takes the parts out of use until the result runs. `front` must be a dialog with a shade. Without a dialog, axe calls the
 * controls in the parts a fault, so a part that is only covered gets `inert`: `alone.ts`.
 */
export function putBehind(parts: readonly HTMLElement[], front: HTMLElement): () => void {
  if (parts.length === 0) return () => undefined;
  if (waiting.size === 0) listen();
  for (const part of parts) {
    const wait = waiting.get(part) ?? { count: 0, hidden: part.getAttribute('aria-hidden') };
    waiting.set(part, wait);
    wait.count += 1;
    if (wait.count > 1) continue;
    part.setAttribute(behindAttribute, '');
    if (wait.hidden !== 'true') part.setAttribute('aria-hidden', 'true');
  }
  fronts.push(front);
  return () => {
    fronts.splice(fronts.lastIndexOf(front), 1);
    for (const part of parts) {
      const wait = waiting.get(part);
      if (!wait) continue;
      wait.count -= 1;
      if (wait.count > 0) continue;
      waiting.delete(part);
      part.removeAttribute(behindAttribute);
      if (wait.hidden === null) part.removeAttribute('aria-hidden');
      else part.setAttribute('aria-hidden', wait.hidden);
    }
    if (waiting.size > 0) return;
    for (const end of ends) end();
    ends = [];
  };
}

function listen(): void {
  tab = undefined;
  frame = null;
  left = false;
  ends = [
    onPageAll(['blur', 'focusout', 'focus', 'focusin'], keepFocus, 'first'),
    onPage('keydown', noteTab, 'first'),
    onPage('keydown', useTab, 'end'),
    onPageAll(presses, refuse, 'first'),
  ];
}

// The pointer

const presses = [
  'pointerdown',
  'mousedown',
  'click',
  'dblclick',
  'auxclick',
  'contextmenu',
  'dragover',
  'drop',
] as const;

/** A part with a high `z-index` can stand above the shade. */
function refuse(event: MouseEvent): void {
  if (!isBehind(event.target)) return;
  // A click of a script, for example on a hidden field for files, and the one of the Enter key in a form
  if (event.type === 'click' && (!event.isTrusted || event.detail === 0)) return;
  event.preventDefault();
  // Or the browser opens the file in the place of the page.
  if (event instanceof DragEvent && event.dataTransfer) event.dataTransfer.dropEffect = 'none';
  stopForAll(event);
}

// The focus

/** The last Tab. The browser moves the focus right after it. */
let tab: { back: boolean; at: number } | undefined;
const soon = 500;
/** The frame with the focus. The page does not hear the keys in it. */
let frame: Element | null = null;
/** The person left the page, for example for the bar of the browser. */
let left = false;
/** The focus is on its way back. If `silent`, nobody hears that it was away. */
let way: { silent: boolean } | undefined;

function noteTab({ key, shiftKey }: KeyboardEvent): void {
  tab = key === 'Tab' ? { back: shiftKey, at: performance.now() } : undefined;
}

const isTab = (): boolean => tab !== undefined && performance.now() - tab.at < soon;

function keepFocus(event: FocusEvent): void {
  const { type, target, relatedTarget: other } = event;
  if (target === window) {
    if (type === 'blur') leavePage();
    return;
  }
  const isEnd = type === 'blur' || type === 'focusout';
  if (way) {
    if (way.silent || isBehind(target)) stopForAll(event);
    return;
  }
  if (isEnd) {
    // The focus comes back at once, so a list that closes with the focus stays open.
    if (isBehind(other) && !isBehind(target) && !isTab()) stopForAll(event);
    return;
  }
  if (!isBehind(target)) {
    if (type === 'focus') {
      frame = null;
      left = false;
    }
    return;
  }
  stopForAll(event);
  if (type === 'focus') giveBack(target, other instanceof HTMLElement && !isBehind(other) ? other : null);
}

function leavePage(): void {
  left = true;
  // The browser says a moment later which frame has the focus.
  setTimeout(() => {
    const { activeElement: active } = document;
    if (!left || !(active instanceof HTMLIFrameElement)) return;
    if (isBehind(active)) giveBack(active, null);
    else frame = active;
  });
}

function giveBack(to: Element, from: HTMLElement | null): void {
  const front = fronts.at(-1);
  if (!front) return;
  const goal = goalOf(to, from, front);
  way = { silent: goal !== undefined && goal === from };
  try {
    goal?.focus({ preventScroll: way.silent });
    if (isBehind(document.activeElement)) focusOn(front);
  } finally {
    way = undefined;
  }
  frame = null;
  left = false;
}

/** The first or the last stop of the window. If a script moved the focus, it is the last place. */
function goalOf(to: Element, from: HTMLElement | null, front: HTMLElement): HTMLElement | undefined {
  const stops = tabStops(front, () => true);
  let back: boolean;
  // With a stop behind the frame, Tab would have found it. So this was Shift and Tab.
  if (!from && frame) back = nextStop(stops, frame, false) !== undefined;
  else if (isTab()) back = tab?.back === true;
  // From the bar of the browser, Tab comes to the start of the page, and Shift and Tab to its end.
  else if (!from && left) back = isAfter(to, front);
  else return from ?? undefined;
  return stops.at(back ? -1 : 0);
}

/** Also for an element that is no control. */
export function focusOn(element: HTMLElement): void {
  if (!element.matches('button, [tabindex]')) {
    element.tabIndex = -1;
    element.addEventListener('blur', () => element.removeAttribute('tabindex'), { once: true });
  }
  element.focus({ preventScroll: true });
}

/** A window of `use-layer.ts` does this itself, because it keeps its keys. A sheet of a workspace does not. */
function useTab(event: KeyboardEvent): void {
  const front = fronts.at(-1);
  if (event.key === 'Tab' && !event.defaultPrevented && front?.contains(document.activeElement))
    goRound(front, event);
}
