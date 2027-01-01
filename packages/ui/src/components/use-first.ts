import { useState } from 'react';

/**
 * The result is true for one call. An effect at the start runs again when an `Activity` or a `Suspense` shows the part again,
 * and it must not take the focus then: the person is at a different place, and on a phone a field opens the keyboard.
 */
export function useFirst(): () => boolean {
  const [isFirst] = useState(() => {
    let next = true;
    return () => {
      const now = next;
      next = false;
      return now;
    };
  });
  return isFirst;
}
