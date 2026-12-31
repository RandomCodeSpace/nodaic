'use client';

import { useEffect } from 'react';
import { watchScroll } from './scroll-mark.ts';

/** Each part that scrolls down calls it, so the mark of its bar shows while the content moves. */
export function useScrollMark(): void {
  useEffect(() => {
    watchScroll();
  }, []);
}

/** The same for a part that has no script of its own. */
export function ScrollMark(): null {
  useScrollMark();
  return null;
}
