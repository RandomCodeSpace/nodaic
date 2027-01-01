/** How long the light stays, in milliseconds: long enough to find the place. */
const stay = 1500;
const timers = new WeakMap<Element, ReturnType<typeof setTimeout>>();

/**
 * Lights an element one time, to say "here it is" after a jump to it. The light is there at once, stays for a moment and
 * goes away at once.
 *
 * Scroll to the element first.
 */
export function flash(element: Element | null): void {
  if (!element) return;
  clearTimeout(timers.get(element));
  element.setAttribute('data-nd-flash', '');
  timers.set(
    element,
    setTimeout(() => element.removeAttribute('data-nd-flash'), stay),
  );
}
