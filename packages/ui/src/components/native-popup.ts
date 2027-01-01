// A list of a `select` and the picker of a date, a time or a color belong to the browser. While one is open, the page still
// gets the key Escape, so a window around it closed too, with all that a person wrote in it.

import { useEffect } from 'react';
import { onPage, stopForAll } from './page-events.ts';

let watched = false;

/** Is a list or a picker of the browser open at this element? */
export function nativePopupIsOpen(target: EventTarget | null): boolean {
  // An option has the focus only in an open list that the page draws.
  if (target instanceof HTMLOptionElement) return true;
  if (!(target instanceof HTMLSelectElement || target instanceof HTMLInputElement)) return false;
  // An older browser does not know it, and most of them give the page no key then.
  return CSS.supports('selector(:open)') && target.matches(':open');
}

/** Closes it, for the Back button. The result is false if none is open. */
export function closeNativePopup(): boolean {
  const { activeElement } = document;
  if (!(activeElement instanceof HTMLElement) || !nativePopupIsOpen(activeElement)) return false;
  const field = activeElement.closest<HTMLElement>('select, input') ?? activeElement;
  // The list of the system closes when the focus goes away, and one that the page draws when a different popover opens.
  activeElement.blur();
  if (field instanceof HTMLSelectElement) {
    const other = document.createElement('div');
    other.popover = 'auto';
    document.body.append(other);
    other.showPopover();
    other.remove();
  }
  field.focus({ preventScroll: true });
  return true;
}

/** Escape is only for the browser, which closes its list. The next one is for the window. */
function keepKey(event: KeyboardEvent): void {
  if (event.key === 'Escape' && nativePopupIsOpen(event.target)) stopForAll(event);
}

function watchKeys(): void {
  watched = true;
  onPage('keydown', keepKey, 'first');
}

/** For each part that closes with Escape, and for a `Select`. It must listen before them, and one time for the page. */
export function useNativePopups(): void {
  useEffect(() => {
    if (watched) return;
    watchKeys();
  }, []);
}
