// What a part needs to be a modal window without a second element for it, so that its content stays mounted.

import { useLayoutEffect, useRef, type RefObject } from 'react';

/** How many parts make an element inert. The application can also do it itself. */
const holds = new WeakMap<Element, number>();

function hold(element: HTMLElement): () => void {
  const count = holds.get(element) ?? 0;
  if (count === 0 && element.inert) return () => undefined;
  holds.set(element, count + 1);
  element.inert = true;
  return () => {
    const left = (holds.get(element) ?? 1) - 1;
    if (left > 0) holds.set(element, left);
    else {
      holds.delete(element);
      element.inert = false;
    }
  };
}

/** Popups and messages of a part go to an element at the end of the page, and they must stay usable. */
const stays = '[data-base-ui-portal], [aria-live], script, style, link';

function holdOthers(element: HTMLElement): () => void {
  const undo: (() => void)[] = [];
  for (let at: Element = element; at.parentElement && at !== document.body; at = at.parentElement)
    for (const other of at.parentElement.children)
      if (
        other !== at &&
        other instanceof HTMLElement &&
        !other.matches(stays) &&
        !other.querySelector(stays)
      )
        undo.push(hold(other));
  return () => {
    for (const run of undo) run();
  };
}

/** Takes an element out of the use of the pointer, the keys and a screen reader. */
export function useInert(element: RefObject<HTMLElement | null>, active: boolean): void {
  useLayoutEffect(() => (active && element.current ? hold(element.current) : undefined), [element, active]);
}

/** Makes the rest of the page inert. */
export function useAlone(element: RefObject<HTMLElement | null>, active: boolean): void {
  useLayoutEffect(
    () => (active && element.current ? holdOthers(element.current) : undefined),
    [element, active],
  );
}

export function isUsable(element: Element | null | undefined): element is HTMLElement {
  return (
    element instanceof HTMLElement &&
    element.isConnected &&
    element !== document.body &&
    !element.matches(':disabled') &&
    !element.closest('[inert]') &&
    element.getClientRects().length > 0 &&
    getComputedStyle(element).visibility === 'visible'
  );
}

export function focusIsNowhere(): boolean {
  const { activeElement: active, body } = document;
  return active === null || active === body;
}

const popup = '[role="menu"], [role="dialog"], [role="listbox"]';

/** The control itself, or the one that opened the menu around it. */
function openerOf(control: Element | null, part: Element | null): Element | null {
  let opener = control;
  for (;;) {
    const around = opener?.closest(popup);
    if (!around?.id || around.contains(part)) return opener;
    const trigger = document.querySelector(`[aria-controls="${CSS.escape(around.id)}"]`);
    if (!trigger || around.contains(trigger)) return opener;
    opener = trigger;
  }
}

interface FocusBack {
  /** What had the focus before React changed the page. A control can go away with the same change. */
  before: Element | null;
  /** The next choices, if the control that opened the part is gone. */
  fallback: () => readonly (Element | null | undefined)[];
  /** Also gives the focus back if nothing has it. */
  always?: boolean;
}

/** When a part with the focus closes, the focus goes to what opened it. Call it before `useInert`. */
export function useFocusBack(
  open: boolean,
  part: RefObject<HTMLElement | null>,
  { before, fallback, always = false }: FocusBack,
): void {
  const was = useRef(open);
  const opener = useRef<Element | null>(null);
  // A menu forgets its button with the same change, so this looks now.
  const next = open && !was.current ? openerOf(before, part.current) : null;
  useLayoutEffect(() => {
    if (was.current === open) return;
    was.current = open;
    if (open) opener.current = next;
    else if (part.current?.contains(document.activeElement) || (always && focusIsNowhere()))
      [opener.current, ...fallback()]
        .filter(isUsable)
        .find((element) => !part.current?.contains(element))
        ?.focus({ preventScroll: true });
  });
}

interface FocusInto {
  before: Element | null;
  /** The rest of the page is inert. */
  modal: boolean;
  /** What is below the part is inert. */
  covers?: boolean;
  target: () => HTMLElement | null | undefined;
}

/** When a part opens, it takes the focus only if the focus is lost. Call it after `useInert`. */
export function useFocusInto(
  open: boolean,
  part: RefObject<HTMLElement | null>,
  { before, modal, covers = false, target }: FocusInto,
): void {
  const was = useRef('');
  useLayoutEffect(() => {
    const now = [open, modal, covers].join();
    if (was.current === now) return;
    was.current = now;
    const { activeElement: active, body } = document;
    if (!open || part.current?.contains(active)) return;
    const had = before !== null && before !== body;
    // A menu gives the focus back by itself.
    if (!modal && (!had || isUsable(active) || before.closest(popup))) return;
    const element = target();
    if (!element) return;
    if (!element.matches('button, [tabindex]')) {
      element.tabIndex = -1;
      element.addEventListener('blur', () => element.removeAttribute('tabindex'), { once: true });
    }
    element.focus({ preventScroll: true });
  });
}

/** True if a menu, a dialog or a list is open, except the given parts. The Escape key is for it. */
export function popupIsOpen(root: Element, own: readonly (Element | null)[]): boolean {
  const popups =
    '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], dialog[open], .nd-popup:not(.nd-tooltip)';
  return [...document.querySelectorAll(popups)].some(
    (popup) =>
      !own.includes(popup) &&
      !popup.contains(root) &&
      // A list in the page is not a popup.
      !(root.contains(popup) && popup.matches('[role="listbox"]')) &&
      !popup.closest('.nd-toaster, [data-closed]') &&
      popup.getClientRects().length > 0,
  );
}
