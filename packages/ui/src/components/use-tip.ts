import { useLayoutEffect } from './use-layout-effect.ts';
import { useState } from 'react';
import { addTip, type Opener, type Tip } from './tooltip-control.ts';

/** Where the tip is open now, or null. The control needs the attribute `tipAttribute` with the same name. */
export function useTip(
  name: string,
  { delay, press, cut }: Omit<Tip, 'show'>,
  off = false,
): { element: Element; by: Opener } | null {
  const [open, setOpen] = useState<{ element: Element; by: Opener } | null>(null);
  // Before the first picture, so that the first press or hover counts
  useLayoutEffect(() => {
    if (off) return undefined;
    const remove = addTip(name, {
      delay,
      press,
      cut,
      show: (element, by) => setOpen(element && { element, by }),
    });
    return () => {
      remove();
      setOpen(null);
    };
  }, [name, delay, press, cut, off]);
  return open;
}
