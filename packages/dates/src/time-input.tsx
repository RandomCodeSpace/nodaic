'use client';

import { TextInput } from '@nodaic/ui';
import { withRef } from '@nodaic/ui/internal';
import type { ForwardedRef, ReactElement } from 'react';
import type { NativeProps } from '@nodaic/ui';

export interface TimeInputProps extends Omit<
  NativeProps<'input'>,
  'type' | 'value' | 'defaultValue' | 'min' | 'max' | 'step'
> {
  /** Hours and minutes with 24 hours, for example `16:30`. */
  value?: string | null;
  defaultValue?: string;
  /** The value is null when the time is empty or not complete. */
  onValueChange?: (value: string | null) => void;
  min?: string;
  max?: string;
  /** The minutes from one time to the next, for example 15. */
  step?: number;
}

/**
 * A time. It is the `input` element of the browser: it shows 12 or 24 hours as the user has them in the
 * system, and a phone shows its own picker.
 */
export const TimeInput = withRef(function TimeInput(
  { value, defaultValue, step = 1, onChange, onValueChange, ...rest }: TimeInputProps,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  return (
    <TextInput
      {...rest}
      ref={ref}
      type="time"
      step={step * 60}
      {...(value === undefined ? { defaultValue } : { value: value ?? '' })}
      onChange={(event) => {
        onChange?.(event);
        onValueChange?.(event.currentTarget.value || null);
      }}
    />
  );
});
