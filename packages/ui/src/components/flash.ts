import { lessMotion } from './less-motion.ts';

/**
 * Lights an element one time, to say "here it is" after a jump to it. With less movement, nothing happens.
 *
 * Scroll to the element first.
 */
export function flash(element: Element | null): void {
  if (!element || lessMotion(element)) return;
  // A second call starts the light again.
  element.removeAttribute('data-nd-flash');
  void element.getBoundingClientRect();
  element.setAttribute('data-nd-flash', '');
  const end = (event: Event): void => {
    if (event.target !== element) return;
    element.removeAttribute('data-nd-flash');
    element.removeEventListener('animationend', end);
  };
  element.addEventListener('animationend', end);
}
