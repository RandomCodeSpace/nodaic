import { useState } from 'react';
import { useFormReset } from './use-form-reset.ts';

/**
 * The value of a control that the browser cannot hold by itself. The application controls it with
 * `value`. If it does not, the control keeps the value, and a reset of the form gives back the first one.
 */
export function useFormValue<Value>(
  control: Parameters<typeof useFormReset>[0],
  value: Value | undefined,
  first: Value,
  onValueChange?: (value: Value) => void,
  onReset?: () => void,
): [Value, (value: Value) => void] {
  const [own, setOwn] = useState(first);
  useFormReset(control, () => {
    setOwn(first);
    onReset?.();
  });
  const change = (next: Value): void => {
    if (value === undefined) setOwn(next);
    onValueChange?.(next);
  };
  return [value === undefined ? own : value, change];
}
