'use client';

import { useEffect } from 'react';
import { watchMarks } from './mark-beat.ts';
import { watchScroll } from './scroll-mark.ts';

/**
 * Each part that scrolls down calls it, so the mark of its bar shows while the content moves. Nearly each page has such a
 * part, so it also starts the timer for the marks of running work.
 */
export function useScrollMark(): void {
  useEffect(() => {
    watchScroll();
    watchMarks();
  }, []);
}

/** The same for a part that has no script of its own. */
export function ScrollMark(): null {
  useScrollMark();
  return null;
}
