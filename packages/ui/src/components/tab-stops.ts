import { isOff } from './off.ts';

const candidates =
  'a[href], area[href], button, input, select, textarea, summary, iframe, audio[controls], video[controls], [contenteditable], [tabindex]';

function isStop(element: HTMLElement): boolean {
  if (element.tabIndex < 0 || element.matches(':disabled') || isOff(element)) return false;
  if (element.getClientRects().length === 0 || getComputedStyle(element).visibility !== 'visible')
    return false;
  // Of a group of radio buttons, the browser goes only to the chosen one.
  if (!(element instanceof HTMLInputElement) || element.type !== 'radio' || element.checked) return true;
  const group = `input[type=radio][name="${CSS.escape(element.name)}"]:checked`;
  return element.name === '' || !(element.form ?? document).querySelector(group);
}

/** Also the elements in an open shadow root, at the place of its element. */
function candidatesIn(root: ParentNode): HTMLElement[] {
  const all = [...root.querySelectorAll<HTMLElement>('*')];
  if (!all.some((element) => element.shadowRoot)) return [...root.querySelectorAll<HTMLElement>(candidates)];
  const found: HTMLElement[] = [];
  for (const element of all) {
    if (element.matches(candidates)) found.push(element);
    if (element.shadowRoot && !isOff(element)) found.push(...candidatesIn(element.shadowRoot));
  }
  return found;
}

/** What the Tab key goes to, in the order of the page. It is for one press, and not for each change of a page. */
export function tabStops(root: ParentNode, wanted: (element: HTMLElement) => boolean): HTMLElement[] {
  return candidatesIn(root).filter((element) => wanted(element) && isStop(element));
}

/** The mark that explains a name. It opens its tip with the focus, so no code gives the focus to it. */
export const isMark = (element: Element): boolean => element.hasAttribute('data-nd-explains');

/** The controls that code can give the focus to, in the order of the page. */
export function controlsIn(root: ParentNode): HTMLElement[] {
  return tabStops(root, (element) => !isMark(element));
}

export function isAfter(element: Element, other: Element): boolean {
  return (other.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

/** The element of the page that has this one in its shadow root, or the element itself. */
function inPage(element: Element): Element {
  const root = element.getRootNode();
  return root instanceof ShadowRoot ? inPage(root.host) : element;
}

/** The stop that comes after an element, or before it. */
export function nextStop(
  stops: readonly HTMLElement[],
  from: Element,
  back: boolean,
): HTMLElement | undefined {
  const at = stops.findIndex((stop) => stop === from);
  if (at !== -1) return stops[at + (back ? -1 : 1)];
  const place = inPage(from);
  return back
    ? stops.findLast((stop) => isAfter(place, inPage(stop)))
    : stops.find((stop) => isAfter(inPage(stop), place));
}

/** The element with the focus, also in a shadow root. */
export function focusedElement(): Element | null {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
  return element;
}

/** Tab goes round in a window. */
export function goRound(root: HTMLElement, event: KeyboardEvent): void {
  const active = focusedElement();
  const stops = tabStops(root, () => true);
  // The browser finds the next one itself.
  if (active && nextStop(stops, active, event.shiftKey)) return;
  event.preventDefault();
  (stops.at(event.shiftKey ? -1 : 0) ?? root).focus();
}

export function nothingHasFocus(): boolean {
  return document.activeElement === null || document.activeElement === document.body;
}

/** A field with words or a list of its own, and not only a choice or a track. A person can lose something in it. */
const written =
  'select, textarea, [contenteditable], input:not([type=checkbox], [type=radio], [type=range], [type=button], [type=submit], [type=hidden])';

export function hasField(root: Element): boolean {
  return root.querySelector(written) !== null;
}
