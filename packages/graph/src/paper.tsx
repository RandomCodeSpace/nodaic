'use client';

import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { readable } from './geometry.ts';
import { watchSize } from './near.ts';

/** The width of a column on a small phone, in pixels. */
const phone = 288;

interface PaperProps {
  /** The width of the drawing, in pixels. */
  width: number;
  /** The name of the drawing. */
  label: string;
  /** The complete drawing is in its place, so nothing scrolls. */
  fit?: boolean;
  /** It shows only in a narrow place. */
  isTurned?: boolean;
  children: ReactNode;
}

/**
 * The box of a picture. While the picture scrolls to the side, the box has a name and a stop of the Tab key, so the
 * keyboard can move it. The server does not know the width of the page. Without a script nobody corrects its answer, so
 * there each picture that can scroll on a phone gets the stop.
 */
export function Paper({ width, label, fit = false, isTurned = false, children }: PaperProps): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(width * readable > phone);
  /** Measured: nothing is outside. A box without a soft edge needs no animation, and each one costs time while a page scrolls. */
  const [fits, setFits] = useState(false);
  useEffect(() => {
    const element = box.current;
    if (fit || !element) return undefined;
    return watchSize(element, () => {
      const now = element.scrollWidth > element.clientWidth + 1;
      // The drawing for the other direction has no size while it does not show.
      setFits(element.clientWidth > 0 && element.scrollWidth <= element.clientWidth);
      // The focus must not go away because the window became wider.
      setScrolls((before) => now || (before && document.activeElement === element));
    });
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- a wider drawing can scroll in the same box
  }, [fit, width]);
  return (
    <div
      ref={box}
      className="nd-graph-paper nd"
      data-turned={isTurned || undefined}
      data-fits={fit || fits || undefined}
      {...(scrolls && !fit ? { tabIndex: 0, role: 'group', 'aria-label': label } : {})}
    >
      {children}
    </div>
  );
}
