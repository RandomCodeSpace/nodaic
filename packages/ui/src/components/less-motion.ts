/**
 * True if the person or the application wants less movement: `data-nd-motion` with `less`, `steps` or `none` on the element or
 * around it, or the setting of the system without `full`. A script that moves something must ask this. The CSS of the
 * components does it alone.
 */
export function lessMotion(element: Element | null = document.documentElement): boolean {
  if (element?.closest('[data-nd-motion="less"], [data-nd-motion="steps"], [data-nd-motion="none"]'))
    return true;
  return (
    matchMedia('(prefers-reduced-motion: reduce)').matches && !element?.closest('[data-nd-motion="full"]')
  );
}
