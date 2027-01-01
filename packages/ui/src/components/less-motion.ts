/**
 * True if nothing must move by itself: the setting of the system, or `data-nd-motion="none"` on the element or around it.
 * `data-nd-motion="full"` moves the spinner also if the system wants less. Only the spinner moves in Nodaic.
 */
export function lessMotion(element: Element | null = document.documentElement): boolean {
  const own = element?.closest('[data-nd-motion]')?.getAttribute('data-nd-motion');
  if (own === 'none') return true;
  return own !== 'full' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
