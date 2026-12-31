import { useMemo } from 'react';

interface Return {
  /** Call it at the end of a layout effect. */
  leave: () => void;
  /**
   * If the part was hidden since the last `leave`, for example in an `Activity`. Call it at the start of the effect. In
   * `StrictMode`, React ends each effect and runs it `again` in the same step.
   */
  isBack: () => 'first' | 'again' | false;
}

/** Tells the first effect after a hidden time from all others. */
export function useReturn(): Return {
  return useMemo(() => {
    let state: 'here' | 'leaves' | 'away' = 'here';
    let isStillBack = false;
    return {
      leave: () => {
        state = 'leaves';
        queueMicrotask(() => {
          if (state === 'leaves') state = 'away';
        });
      },
      isBack: () => {
        const isFirst = state === 'away';
        state = 'here';
        if (!isFirst) return isStillBack && 'again';
        isStillBack = true;
        queueMicrotask(() => {
          isStillBack = false;
        });
        return 'first';
      },
    };
  }, []);
}
