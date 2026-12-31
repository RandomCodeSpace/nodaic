import { isOff } from './off.ts';

/** Where a person writes or chooses. A switch or a check box is no reason to jump over the text before it. */
const fields = [
  'input:not([type="checkbox"], [type="radio"], [type="button"], [type="submit"], [type="reset"], [type="file"], [type="range"], [type="color"], [type="hidden"])',
  'textarea',
  'select',
  '[role="combobox"]',
  '[contenteditable="true"]',
].join();

const controls = 'a[href], button:not(:disabled), [tabindex="0"]';

/** What the application gave the focus with `autoFocus`, or the first field. On a touch screen, a field opens the keyboard. */
function fieldIn(popup: HTMLElement, touch: boolean): HTMLElement | undefined {
  const { activeElement } = document;
  if (activeElement instanceof HTMLElement && activeElement !== popup && popup.contains(activeElement))
    return activeElement;
  if (touch) return undefined;
  return [...popup.querySelectorAll<HTMLElement>(fields)].find(
    (field) =>
      !field.matches(':disabled, [tabindex="-1"]') && !isOff(field) && field.getClientRects().length > 0,
  );
}

/**
 * What gets the focus when a window opens: its first field. Without a field, it is the text, so that the arrow keys scroll
 * it at once, and a screen reader says the title. A ring in the corner would take the eye away from the text, so there is
 * none until the focus goes on.
 */
export function firstFocus(popup: HTMLElement, touch: boolean): HTMLElement {
  const field = fieldIn(popup, touch);
  if (field) return field;
  // It is a template text, because not each window needs these styles, and the build looks for the names in the normal texts.
  const body = popup.querySelector<HTMLElement>(`:scope > .nd-body-room > .nd-body`);
  const control = popup.querySelector(controls);
  // From the text, the Tab key goes on. A control in the head would be left out, but not if the text must scroll.
  const skips = body && control && body.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_PRECEDING;
  const start = body && (!skips || body.scrollHeight > body.clientHeight) ? body : popup;
  if (!start.hasAttribute('tabindex')) start.tabIndex = -1;
  start.setAttribute('data-nd-start', '');
  const leave = (): void => {
    // The browser itself can lose the focus, and gives it back to the same element.
    if (document.activeElement === start) return;
    start.removeAttribute('data-nd-start');
    start.removeEventListener('blur', leave);
  };
  start.addEventListener('blur', leave);
  return start;
}
