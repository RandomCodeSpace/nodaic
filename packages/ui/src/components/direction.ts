'use client';

import { useCallback, useState, type RefObject } from 'react';

type Direction = 'ltr' | 'rtl';

/**
 * The direction of an element. The attribute `dir` says it, as in all CSS here. So the browser calculates no style for the
 * question, also in the middle of a change of the page.
 */
export function directionOf(element: Element): Direction {
  const from = element.closest('[dir]');
  const direction = from?.getAttribute('dir')?.toLowerCase() ?? 'ltr';
  if (direction === 'ltr' || direction === 'rtl') return direction;
  // With `auto`, the text decides.
  return from && getComputedStyle(from).direction === 'rtl' ? 'rtl' : 'ltr';
}

export function isRtl(element: Element): boolean {
  return directionOf(element) === 'rtl';
}

/**
 * The direction of an element in the page. A popup is not inside that element, so it gets the
 * direction from here. It is undefined until an element is read. A part that comes into the page later than its element gives
 * it as `from`, and then it needs no second drawing.
 */
export function useDirectionOf(
  from?: RefObject<Element | null>,
): [Direction | undefined, (element: Element | null | undefined) => void] {
  const [direction, setDirection] = useState<Direction | undefined>(() =>
    from?.current ? directionOf(from.current) : undefined,
  );
  const read = useCallback((element: Element | null | undefined) => {
    if (element) setDirection(directionOf(element));
  }, []);
  return [direction, read];
}
