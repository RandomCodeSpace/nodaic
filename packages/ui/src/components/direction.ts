'use client';

import { useCallback, useState } from 'react';

type Direction = 'ltr' | 'rtl' | undefined;

/**
 * The direction of an element in the page. A popup is not inside that element, so it gets the
 * direction from here. It is undefined until an element is read.
 */
export function useDirectionOf(): [Direction, (element: Element | null | undefined) => void] {
  const [direction, setDirection] = useState<Direction>();
  const read = useCallback((element: Element | null | undefined) => {
    if (element) setDirection(getComputedStyle(element).direction === 'rtl' ? 'rtl' : 'ltr');
  }, []);
  return [direction, read];
}
