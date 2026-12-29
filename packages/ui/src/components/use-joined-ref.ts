import { useCallback, useRef, type ForwardedRef, type RefCallback, type RefObject } from 'react';

/**
 * One ref for an element that the component and the application both need. It changes only if one of
 * the two changes, so `own` must be a ref object or a function that stays the same.
 *
 * In React 19, a ref of the application can return a function that cleans up. React 18 does not know
 * this, and warns about a returned function. Thus the function stays here, and runs at the end.
 */
export function useJoinedRef<Target>(
  own: RefObject<Target | null> | ((element: Target | null) => void),
  ref: ForwardedRef<Target>,
): RefCallback<Target> {
  const cleanup = useRef<unknown>(null);
  return useCallback(
    (element: Target | null): void => {
      give(own, element);
      const end = cleanup.current;
      cleanup.current = null;
      if (element === null && typeof end === 'function') end();
      else cleanup.current = give(ref, element);
    },
    [own, ref],
  );
}

function give<Target>(ref: ForwardedRef<Target>, element: Target | null): unknown {
  if (typeof ref === 'function') return ref(element);
  if (ref) ref.current = element;
  return undefined;
}
