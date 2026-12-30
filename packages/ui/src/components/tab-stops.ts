const candidates =
  'a[href], area[href], button, input, select, textarea, summary, iframe, audio[controls], video[controls], [contenteditable], [tabindex]';

function isStop(element: HTMLElement): boolean {
  if (element.tabIndex < 0 || element.matches(':disabled') || element.closest('[inert]')) return false;
  if (element.getClientRects().length === 0 || getComputedStyle(element).visibility !== 'visible')
    return false;
  // Of a group of radio buttons, the browser goes only to the chosen one.
  if (!(element instanceof HTMLInputElement) || element.type !== 'radio' || element.checked) return true;
  const group = `input[type=radio][name="${CSS.escape(element.name)}"]:checked`;
  return element.name === '' || !(element.form ?? document).querySelector(group);
}

/** What the Tab key goes to, in the order of the page. It is for one press, and not for each change of a page. */
export function tabStops(root: ParentNode, wanted: (element: HTMLElement) => boolean): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(candidates)].filter(
    (element) => wanted(element) && isStop(element),
  );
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

/** Tab goes from the last control to the first one, and with Shift back, so a part with a field stays open. */
export function stayInside(root: HTMLElement, back: boolean): boolean {
  const stops = tabStops(root, () => true);
  const [from, to] = back ? [stops[0], stops.at(-1)] : [stops.at(-1), stops[0]];
  if (
    !to ||
    (document.activeElement !== from &&
      root.contains(document.activeElement) &&
      document.activeElement !== root)
  )
    return false;
  if (document.activeElement === root && !back) return false;
  to.focus();
  return true;
}
