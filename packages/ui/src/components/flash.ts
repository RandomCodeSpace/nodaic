import { lessMotion } from './less-motion.ts';

/** How long the light stays without movement, in milliseconds. */
const still = 1500;
const timers = new WeakMap<Element, ReturnType<typeof setTimeout>>();

/**
 * Lights an element one time, to say "here it is" after a jump to it. With less movement, the light is there at once, stays
 * for a moment and goes away at once.
 *
 * Scroll to the element first.
 */
export function flash(element: Element | null): void {
  if (!element) return;
  clearTimeout(timers.get(element));
  // A second call starts the light again.
  element.removeAttribute('data-nd-flash');
  if (lessMotion(element)) {
    element.setAttribute('data-nd-flash', 'still');
    timers.set(
      element,
      setTimeout(() => element.removeAttribute('data-nd-flash'), still),
    );
    return;
  }
  void element.getBoundingClientRect();
  element.setAttribute('data-nd-flash', '');
  const end = (event: Event): void => {
    if (event.target !== element) return;
    element.removeEventListener('animationend', end);
    // The person can switch the movement off in the meantime.
    if (element.getAttribute('data-nd-flash') === '') element.removeAttribute('data-nd-flash');
  };
  element.addEventListener('animationend', end);
}
