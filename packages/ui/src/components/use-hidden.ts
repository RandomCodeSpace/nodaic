import { useContext, useEffect, useInsertionEffect, useRef, useState } from 'react';
import { CoverContext } from './covered-context.ts';

interface Hidden {
  /** The part is out of the page, and not only hidden. It is right from the end of a layout effect on. */
  isGone: () => boolean;
  /** True in the layout effects that run because the part shows again. */
  isBack: () => boolean;
}

/**
 * Runs `hide` when an `Activity` of React hides the part, for example the last page of an application. React ends all effects
 * then, as for a part that goes away, but not an insertion effect. A `Suspense` that waits ends only the layout effects, so what
 * is open stays open. In `StrictMode`, React ends all effects and runs them again in the same step.
 *
 * `hide` also runs when the application covers the part with `Covered`. No effect ends then.
 */
export function useHidden(hide?: () => void): Hidden {
  const latest = useRef(hide);
  useEffect(() => {
    latest.current = hide;
  });
  const [own] = useState(() => {
    let isGone = false;
    let isBack = false;
    let isHere = false;
    return {
      isGone: () => isGone,
      isBack: () => isBack,
      come: () => {
        isGone = false;
        return () => {
          isGone = true;
        };
      },
      start: () => {
        isHere = true;
        queueMicrotask(() => {
          if (isHere) isBack = false;
        });
        return () => {
          isHere = false;
          queueMicrotask(() => {
            if (isHere || isGone) return;
            isBack = true;
            latest.current?.();
          });
        };
      },
    };
  });
  useInsertionEffect(() => own.come(), [own]);
  useEffect(() => own.start(), [own]);
  const cover = useContext(CoverContext);
  useEffect(() => cover?.add(() => latest.current?.()), [cover]);
  return own;
}
