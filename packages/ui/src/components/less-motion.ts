/**
 * True if the person or the application wants less movement: the setting of the system, or `data-nd-motion` with `less`
 * or `steps` on the element or around it. A script that moves something must ask this. The CSS of the components does it alone.
 */
export function lessMotion(element: Element | null = document.documentElement): boolean {
  return (
    matchMedia('(prefers-reduced-motion: reduce)').matches ||
    Boolean(element?.closest('[data-nd-motion="less"], [data-nd-motion="steps"]'))
  );
}
