import { useCallback, useLayoutEffect, useRef, useState } from 'react';

const useStartEffect = typeof document === 'undefined' ? (): void => undefined : useLayoutEffect;

/** A function that never changes, but always runs the newest code. Use it only for events. */
export function useEvent<Values extends unknown[], Result>(
  run: (...values: Values) => Result,
): (...values: Values) => Result {
  const newest = useRef(run);
  useStartEffect(() => {
    newest.current = run;
  });
  return useCallback((...values: Values) => newest.current(...values), []);
}

/** A value that the application controls with `value`, or that the table keeps itself. */
export function useValue<Value>(
  value: Value | undefined,
  first: Value,
  onChange: ((value: Value) => void) | undefined,
): [Value, (value: Value) => void] {
  const [own, setOwn] = useState(first);
  const change = useEvent((next: Value) => {
    if (value === undefined) setOwn(next);
    onChange?.(next);
  });
  return [value ?? own, change];
}

export { useStartEffect };
