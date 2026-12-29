import { useEffect, useState, type RefObject } from 'react';

type FormElement = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/**
 * The value of a control that the browser cannot hold by itself. The application controls it with
 * `value`. If it does not, the control keeps the value, and a reset of the form gives back the first one.
 */
export function useFormValue<Value>(
  control: RefObject<FormElement | null>,
  value: Value | undefined,
  first: Value,
  onValueChange?: (value: Value) => void,
  onReset?: () => void,
): [Value, (value: Value) => void] {
  const [own, setOwn] = useState({ value: first });
  useEffect(() => {
    const form = control.current?.form;
    const reset = (event: Event): void => {
      // The browser resets its own values after this event. The next render must come later.
      setTimeout(() => {
        if (event.defaultPrevented) return;
        setOwn({ value: first });
        onReset?.();
      });
    };
    form?.addEventListener('reset', reset);
    return () => {
      form?.removeEventListener('reset', reset);
    };
  }, [control, first, onReset]);
  const change = (next: Value): void => {
    if (value === undefined) setOwn({ value: next });
    onValueChange?.(next);
  };
  return [value === undefined ? own.value : value, change];
}
