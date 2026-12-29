'use client';

import { TextInput } from '@nodaic/ui';
import { cx, useFieldControl, withRef } from '@nodaic/ui/internal';
import {
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
} from 'react';
import { Days, dateLimits, type DateLimits } from './calendar.tsx';
import { useFormReset, useValue } from './hooks.ts';
import { isIsoDate, type IsoDate } from './iso.ts';
import { Popup } from './popup.tsx';
import { useTyped } from './use-typed.ts';
import { useDatesWords } from './words.tsx';
import type { ValueProps } from './value.ts';
import type { NativeProps } from '@nodaic/ui';

export type DatePickerProps = DateLimits &
  ValueProps<IsoDate> &
  Omit<NativeProps<'input'>, 'type' | 'value' | 'defaultValue' | 'min' | 'max'> & {
    /** The value is null when the field is empty. */
    onValueChange?: (value: IsoDate | null) => void;
  };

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
    form,
    disabled = false,
    readOnly = false,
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
  const [raw, setValue] = useValue<IsoDate | null>(given, defaultValue, onValueChange);
  const value = isIsoDate(raw) ? raw : null;
  const parent = useFieldControl({});
  const locked = disabled || readOnly;
  if (open && locked) setOpen(false);
  const limits = dateLimits({ min, max, unavailable, locale, today });
  const { field, day, problem, fault, forget } = useTyped(value, setValue, limits, text);
  // The browser stops a form with a text that is not a date, also while the user types.
  useEffect(() => {
    input.current?.setCustomValidity(problem ?? '');
  }, [problem]);
  useFormReset(input, () => {
    forget();
    if (given === undefined) setValue(isIsoDate(defaultValue) ? defaultValue : null);
  });
  return (
    <div className={cx('nd-date', className)}>
      <div ref={box} className="nd-date-box nd">
        <TextInput
          autoComplete="off"
          aria-label={parent.id || rest['aria-labelledby'] ? undefined : text.date}
          placeholder={field.placeholder}
          {...rest}
          type="text"
          {...(fault ? { 'aria-invalid': true, 'aria-describedby': `${id}fault` } : {})}
          ref={input}
          form={form}
          disabled={disabled}
          readOnly={readOnly}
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
            if (event.key === 'ArrowDown' && event.altKey && !locked) setOpen(true);
          }}
        />
        <Popup
          open={open}
          onOpenChange={setOpen}
          anchor={box}
          openLabel={text.openCalendar}
          label={text.calendar}
          disabled={locked}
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
      {name ? <input type="hidden" name={name} form={form} value={day ?? ''} disabled={disabled} /> : null}
      {fault ? (
        <p id={`${id}fault`} className="nd-field-error nd" role="alert">
          {fault}
        </p>
      ) : null}
    </div>
  );
});
