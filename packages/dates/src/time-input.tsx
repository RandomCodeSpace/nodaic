'use client';

import { TextInput } from '@nodaic/ui';
import { cx, useFieldControl, withRef } from '@nodaic/ui/internal';
import type { ForwardedRef, ReactElement } from 'react';
import type { ValueProps } from './value.ts';
import type { NativeProps } from '@nodaic/ui';
import { useDatesWords } from './words.tsx';
import type { Digit } from './iso.ts';

type Hour = `${0 | 1}${Digit}` | '20' | '21' | '22' | '23';
/** Hours and minutes on a 24-hour clock. */
export type Time = `${Hour}:${0 | 1 | 2 | 3 | 4 | 5}${Digit}`;

function isTime(value: unknown): value is Time {
  return typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export type TimeInputProps = ValueProps<Time> &
  Omit<NativeProps<'input'>, 'type' | 'value' | 'defaultValue' | 'min' | 'max' | 'step'> & {
    /** The value is null when the time is empty or not complete. */
    onValueChange?: (value: Time | null) => void;
    min?: Time;
    max?: Time;
    /** The minutes from one time to the next, for example 15. */
    step?: number;
  };

/**
 * A time. It is the `input` element of the browser: it shows 12 or 24 hours as the user has them in the
 * system, and a phone shows its own picker.
 */
export const TimeInput = withRef(function TimeInput(
  { value, defaultValue, min, max, step = 1, onChange, onValueChange, className, ...rest }: TimeInputProps,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  const text = useDatesWords();
  const field = useFieldControl({});
  return (
    <span className={cx('nd-time-box', className)}>
      <TextInput
        aria-label={field.id || rest['aria-labelledby'] ? undefined : text.time}
        {...rest}
        ref={ref}
        type="time"
        step={step > 0 ? step * 60 : 60}
        min={isTime(min) ? min : undefined}
        max={isTime(max) ? max : undefined}
        {...(value === undefined
          ? { defaultValue: isTime(defaultValue) ? defaultValue : undefined }
          : { value: isTime(value) ? value : '' })}
        onChange={(event) => {
          onChange?.(event);
          const next = event.currentTarget.value;
          onValueChange?.(isTime(next) ? next : null);
        }}
      />
      <svg
        viewBox="0 0 16 16"
        width="16"
        height="16"
        aria-hidden="true"
        focusable="false"
        className="nd-icon nd-time-icon nd"
      >
        <path d="M13.5 8a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0zM8 4.75V8l2.25 1.5" />
      </svg>
    </span>
  );
});
