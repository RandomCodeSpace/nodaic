import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react';
import { onPage } from '@nodaic/ui/internal';
import { isIsoDate, today, type IsoDate } from './iso.ts';

function never(): () => void {
  return () => undefined;
}

/** The day of today. The server does not know the place of the user, so it is undefined there. */
export function useToday(given: IsoDate | undefined): IsoDate | undefined {
  const own = useSyncExternalStore(never, today, () => undefined);
  return isIsoDate(given) ? given : own;
}

/** A value that the application controls with `value`, or that the control keeps itself. */
export function useValue<Value>(
  value: Value | undefined,
  first: Value,
  onChange: ((value: Value) => void) | undefined,
): [Value, (value: Value) => void] {
  const [own, setOwn] = useState(first);
  return [
    value === undefined ? own : value,
    (next) => {
      if (value === undefined) setOwn(next);
      onChange?.(next);
    },
  ];
}

/** Runs when the form around the element goes back to its first values. */
export function useFormReset(element: RefObject<HTMLInputElement | null>, reset: () => void): void {
  useEffect(() => {
    // The browser changes the fields only after the event, and only if nothing cancels it.
    const later = (event: Event): void => {
      // The form of a field with `form` can come and go, so ask for it at each reset.
      if (event.target !== element.current?.form) return;
      setTimeout(() => {
        if (!event.defaultPrevented) reset();
      });
    };
    return onPage('reset', later);
  });
}
