'use client';

import { useContext, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { CoverContext, type Cover } from './covered-context.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

export interface CoveredProps {
  /** Your application has something above this part of the page now, and nobody sees or uses the part. */
  value: boolean;
  children: ReactNode;
}

/**
 * For a page that stays ready behind a different one without an `Activity`, for example with `content-visibility: hidden`. When
 * `value` becomes true, all that is open above the page closes with the reason `hidden`, and no focus goes back. It has no
 * element, and nothing runs when the page shows again.
 */
export function Covered({ value, children }: CoveredProps): ReactElement {
  const around = useContext(CoverContext);
  const [own] = useState((): Cover & { tell: () => void } => {
    const parts = new Set<() => void>();
    return {
      add: (hide) => {
        parts.add(hide);
        return () => parts.delete(hide);
      },
      tell: () => {
        for (const hide of parts) hide();
      },
    };
  });
  const was = useRef(value);
  useLayoutEffect(() => {
    if (value && !was.current) own.tell();
    was.current = value;
  }, [own, value]);
  useEffect(() => around?.add(own.tell), [around, own]);
  return <CoverContext.Provider value={own}>{children}</CoverContext.Provider>;
}
