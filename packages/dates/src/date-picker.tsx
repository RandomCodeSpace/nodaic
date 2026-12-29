'use client';

import { TextInput } from '@nodaic/ui';
import { cx, withRef } from '@nodaic/ui/internal';
import {
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type ComponentProps,
  type ForwardedRef,
  type ReactElement,
} from 'react';
import { Days, type DateLimits } from './calendar.tsx';
import { useFormReset, useValue } from './hooks.ts';
import type { IsoDate } from './iso.ts';
import { Popup } from './popup.tsx';
import { useTyped } from './use-typed.ts';
import { useDatesWords } from './words.tsx';

export interface DatePickerProps
  extends DateLimits, Omit<ComponentProps<'input'>, 'type' | 'value' | 'defaultValue' | 'min' | 'max'> {
  value?: IsoDate | null;
  defaultValue?: IsoDate | null;
  /** The value is null when the field is empty. */
  onValueChange?: (value: IsoDate | null) => void;
}

/** A date that the user types or selects in a calendar. Use it in a `Field`. A form gets the ISO text. */
export const DatePicker = withRef(function DatePicker(
  {
    value: given,
    defaultValue = null,
    onValueChange,
    min,
    max,
    unavailable,
    locale,
    today,
    name,
    disabled = false,
    className,
    onChange,
    onBlur,
    onKeyDown,
    ...rest
  }: DatePickerProps,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useImperativeHandle<HTMLInputElement | null, HTMLInputElement | null>(ref, () => input.current);
  const text = useDatesWords();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useValue<IsoDate | null>(given, defaultValue, onValueChange);
  const limits = { min, max, unavailable, locale, today };
  const { field, fault, forget } = useTyped(value, setValue, limits, text);
  // The browser stops a form with a text that is not a date.
  useEffect(() => {
    input.current?.setCustomValidity(fault ?? '');
  }, [fault]);
  useFormReset(input, () => {
    forget();
    if (given === undefined) setValue(defaultValue);
  });
  return (
    <div className={cx('nd-date', className)}>
      <div ref={box} className="nd-date-box">
        <TextInput
          autoComplete="off"
          placeholder={field.placeholder}
          {...rest}
          {...(fault ? { 'aria-invalid': true, 'aria-describedby': `${id}fault` } : {})}
          ref={input}
          disabled={disabled}
          value={field.value}
          onChange={(event) => {
            onChange?.(event);
            field.onChange(event.currentTarget.value);
          }}
          onBlur={(event) => {
            onBlur?.(event);
            field.onFinish();
          }}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            if (event.key === 'Enter') field.onFinish();
            if (event.key === 'ArrowDown' && event.altKey) setOpen(true);
          }}
        />
        <Popup
          open={open}
          onOpenChange={setOpen}
          anchor={box}
          openLabel={text.openCalendar}
          label={text.calendar}
          disabled={disabled}
        >
          <Days
            {...limits}
            value={value}
            onSelect={(next) => {
              forget();
              if (next !== value) setValue(next);
              setOpen(false);
            }}
          />
        </Popup>
      </div>
      {name ? <input type="hidden" name={name} value={value ?? ''} disabled={disabled} /> : null}
      {fault ? (
        <p id={`${id}fault`} className="nd-field-error" role="alert">
          {fault}
        </p>
      ) : null}
    </div>
  );
});
