// What a part needs to be a modal window without a second element for it, so that its content stays mounted.

import { useInsertionEffect, useRef, useState, type RefObject } from 'react';
import { focusOn, putBehind } from './behind.ts';
import { isOff } from './off.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

/** How many parts make an element inert. */
const holds = new WeakMap<Element, number>();
/** The value of `inert` from here. The application can also set it, with a different value, and then it stays. */
const ours = 'nd';

/**
 * Takes a part out of use that is closed, or covered by something that is no window. The rest of a page goes behind its
 * window: `behind.ts`. The result ends this, and the last one of more than one gives it back.
 */
function hold(element: HTMLElement): () => void {
  const count = holds.get(element) ?? 0;
  if (count === 0 && element.hasAttribute('inert')) return () => undefined;
  holds.set(element, count + 1);
  if (count === 0) element.setAttribute('inert', ours);
  return () => {
    const left = (holds.get(element) ?? 1) - 1;
    if (left > 0) holds.set(element, left);
    else {
      holds.delete(element);
      if (element.getAttribute('inert') === ours) element.removeAttribute('inert');
    }
  };
}

/** Popups and messages go to an element at the end of the page, and they must stay usable. */
const portal = '[data-base-ui-portal]';
const stays = `${portal}, script, style, link`;
const controls = 'a, button, input, select, textarea, [tabindex]';

function staysUsable(element: Element): boolean {
  return element.matches(stays) || (element.matches('[aria-live]') && !element.querySelector(controls));
}

function findBeside(element: Element, parts: HTMLElement[]): void {
  for (const other of element.parentElement?.children ?? [])
    if (other !== element && !other.contains(element)) findAround(other, parts);
}

function findAround(element: Element, parts: HTMLElement[]): void {
  if (!(element instanceof HTMLElement) || staysUsable(element)) return;
  if (!element.querySelector(portal)) parts.push(element);
  else for (const part of element.children) findAround(part, parts);
}

/** All that is beside the element in `end`. */
function othersOf(element: HTMLElement, end: Element): HTMLElement[] {
  const parts: HTMLElement[] = [];
  for (let at: Element | null = element; at && at !== end; at = at.parentElement) findBeside(at, parts);
  return parts;
}

interface Alone {
  element: HTMLElement;
  end: Element;
  /** What keeps the focus. */
  popup: HTMLElement;
  /** The outermost workspace around the window. It is a layer of its own, so it goes up with the window. */
  frame: Element | null;
  release: () => void;
}

/** The windows that are open. Only the newest one puts the rest behind it, or two of them would lock each other. */
const windows: Alone[] = [];

function holdNewest(): void {
  const newest = windows.at(-1);
  if (!newest) return;
  const { element, end, popup } = newest;
  const others = othersOf(element, end);
  if (end === document.body) newest.release = putBehind(others, popup);
  else {
    const undo = others.map(hold);
    newest.release = () => {
      for (const run of undo) run();
    };
  }
}

function raiseFrames(frame: Element | null): void {
  frame?.toggleAttribute(
    'data-window',
    windows.some((one) => one.frame === frame),
  );
}

/**
 * Takes the rest of `end` out of use, but not the popups and the messages at the end of the page. The focus stays in the
 * element, or in the part `popup` of it.
 */
export function standAlone(element: HTMLElement, end: Element, popup = element): () => void {
  const frame = end === document.body ? element.closest(`.nd-workspace:not([data-inside])`) : null;
  const own: Alone = { element, end, popup, frame, release: () => undefined };
  windows.at(-1)?.release();
  windows.push(own);
  holdNewest();
  raiseFrames(frame);
  return () => {
    const newest = windows.at(-1) === own;
    windows.splice(windows.indexOf(own), 1);
    raiseFrames(frame);
    if (!newest) return;
    own.release();
    holdNewest();
  };
}

/** Takes an element out of the use of the pointer, the keys and a screen reader. */
export function useInert(element: RefObject<HTMLElement | null>, active: boolean): void {
  const release = useRef<() => void>(undefined);
  // Before all layout effects, because one of them can give the focus to a part in it.
  useInsertionEffect(() => {
    if (active) return;
    release.current?.();
    release.current = undefined;
  }, [active]);
  // Without an end: a part that is hidden for a time keeps it, and nothing changes when it shows again.
  useLayoutEffect(() => {
    if (active && element.current) release.current ??= hold(element.current);
  }, [element, active]);
}

/** Takes the rest of the page out of use, or only the rest of the element `within`. */
export function useAlone(
  element: RefObject<HTMLElement | null>,
  active: boolean,
  within?: RefObject<HTMLElement | null>,
): void {
  useLayoutEffect(
    () =>
      active && element.current ? standAlone(element.current, within?.current ?? document.body) : undefined,
    [element, active, within],
  );
}

/** False if the application hides the element or something around it, or makes it inert. */
export function isShown(element: HTMLElement): boolean {
  if (element.closest(`[inert]:not([inert="${ours}"])`)) return false;
  // Safari 16.4 does not have `checkVisibility`, and also no `content-visibility`.
  const drawn = 'checkVisibility' in element ? element.checkVisibility() : isDrawn(element);
  return drawn && getComputedStyle(element).visibility === 'visible';
}

function isDrawn(element: Element): boolean {
  return element.getClientRects().length > 0;
}

/**
 * Follows if the element is visible in the page, while `active`. Only a change of an attribute around the element or of its
 * size starts a look. It is `undefined` if it is not active, and before the first picture of the element.
 */
export function useShown(element: RefObject<HTMLElement | null>, active: boolean): boolean | undefined {
  const [shown, setShown] = useState<boolean>();
  const [was, setWas] = useState(false);
  if (was !== active) {
    setWas(active);
    // An element that is in the page already needs no second picture for the answer.
    setShown(active && element.current ? isShown(element.current) : undefined);
  }
  useLayoutEffect(() => {
    const node = element.current;
    if (!active || !node) return undefined;
    const look = (): void => setShown(isShown(node));
    const changes = new MutationObserver(look);
    for (let at: Element | null = node; at; at = at.parentElement)
      changes.observe(at, { attributeFilter: ['hidden', 'inert', 'class', 'style', 'open'] });
    // Its first message is the first look. It comes after the layout that the browser does for its picture. A look right here
    // would do all styles of the page one time more, while the application starts. React draws after the picture: with
    // `flushSync`, a size can change in the message, and the browser reports this as an error of the page.
    const sizes = new ResizeObserver(look);
    sizes.observe(node);
    return () => {
      changes.disconnect();
      sizes.disconnect();
    };
  }, [element, active]);
  return shown;
}

export function isUsable(element: Element | null | undefined): element is HTMLElement {
  return (
    element instanceof HTMLElement &&
    element.isConnected &&
    element !== document.body &&
    !element.matches(':disabled') &&
    !isOff(element) &&
    isDrawn(element) &&
    getComputedStyle(element).visibility === 'visible'
  );
}

/** The page itself, or the content of a workspace: it gets the focus from a press between its controls. */
function isNowhere(element: Element | null): boolean {
  return element === null || element === document.body || element.matches(`main.nd-workspace-main`);
}

export function focusIsNowhere(): boolean {
  return isNowhere(document.activeElement);
}

const popups = '[role="menu"], [role="dialog"], [role="listbox"]';

/** The control, the one that opened the menu around it, and so on. */
export function openersOf(control: Element | null): Element[] {
  const openers: Element[] = [];
  for (let at = control; at && !openers.includes(at);) {
    openers.push(at);
    const { id } = at.closest(popups) ?? { id: '' };
    at = id ? document.querySelector(`[aria-controls="${CSS.escape(id)}"]`) : null;
  }
  return openers;
}

interface FocusBack {
  /** What had the focus before React changed the page. A control can go away with the same change. */
  before: Element | null;
  /** The next choices, if the control that opened the part is gone. */
  fallback: () => readonly (Element | null | undefined)[];
  /** Also gives the focus back if nothing has it. */
  always?: boolean;
  /** Says if the part is visible in the page. A hidden part does not move the focus. */
  isSeen: () => boolean;
}

/** When a part with the focus closes, the focus goes to what opened it. Call it before `useInert`. */
export function useFocusBack(
  open: boolean,
  part: RefObject<HTMLElement | null>,
  { before, fallback, always = false, isSeen }: FocusBack,
): void {
  const was = useRef(open);
  const opener = useRef<readonly Element[]>([]);
  // A menu forgets its button with the same change, so this looks now.
  const openers = openersOf(before);
  useLayoutEffect(() => {
    if (was.current === open) return;
    was.current = open;
    // An item of a menu is gone at the end, and then its button is the next choice.
    if (open) opener.current = openers;
    else if ((part.current?.contains(document.activeElement) || (always && focusIsNowhere())) && isSeen())
      [...opener.current, ...fallback()]
        .filter(isUsable)
        .find((element) => !isNowhere(element) && !part.current?.contains(element))
        ?.focus({ preventScroll: true });
  });
}

interface FocusInto {
  before: Element | null;
  /** The rest of the page is out of use. */
  modal: boolean;
  /** What is below the part is out of use. */
  covers?: boolean;
  /** The part is visible in the page. It is undefined if nobody knows it yet. */
  shown: boolean | undefined;
  /** Looks at it now. */
  isSeen: () => boolean;
  target: () => HTMLElement | null | undefined;
}

/**
 * When a part opens, it takes the focus only if the focus is lost. A part that was open and hidden comes back without the
 * focus. Call it after `useInert`.
 */
export function useFocusInto(
  open: boolean,
  part: RefObject<HTMLElement | null>,
  { before, modal, covers = false, shown, isSeen, target }: FocusInto,
): void {
  const was = useRef('');
  /** The part was open when the application hid it. */
  const hidden = useRef(false);
  const last = useRef(false);
  useLayoutEffect(() => {
    if (shown === undefined) return;
    if (!shown) {
      if (last.current) hidden.current = open;
      else if (!open) hidden.current = false;
      last.current = false;
      return;
    }
    const again = !last.current && hidden.current;
    last.current = true;
    hidden.current = false;
    const now = [open, modal, covers].join();
    if (was.current === now) return;
    was.current = now;
    if (again) return;
    const { activeElement: active } = document;
    if (!open || part.current?.contains(active)) return;
    // A menu gives the focus back by itself.
    if (!modal && (!before || isNowhere(before) || isUsable(active) || before.closest(popups))) return;
    const element = target();
    if (element && isSeen()) focusOn(element);
  });
}

/** True if a menu, a dialog or a list is open above the workspace. The Escape key is for it. */
export function popupIsOpen(root: Element): boolean {
  const all = `${popups}, [role="alertdialog"], dialog[open], .nd-popup:not(.nd-tooltip)`;
  return [...document.querySelectorAll(all)].some(
    (popup) =>
      !popup.matches(`.nd-workspace-place, .nd-workspace-sidebar`) &&
      !popup.contains(root) &&
      // A list in the page is not a popup.
      !(root.contains(popup) && popup.matches('[role="listbox"]')) &&
      !popup.closest(`.nd-toaster, [data-closed]`) &&
      !isOff(popup) &&
      isDrawn(popup),
  );
}
