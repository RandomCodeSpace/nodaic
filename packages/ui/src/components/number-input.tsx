'use client';

import {
  useImperativeHandle,
  useRef,
  useState,
  type ComponentProps,
  type ForwardedRef,
  type ReactElement,
} from 'react';
import { useFieldControl } from './field.tsx';
import { MinusIcon, PlusIcon } from './icons.tsx';
import { Frame, FrameButton } from './input-group.tsx';
import { atStep, clamp } from './step.ts';
import { useFormValue } from './use-form-value.ts';
import { useStarted } from './use-started.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface NumberInputProps extends Omit<
  ComponentProps<'input'>,
  'type' | 'value' | 'defaultValue' | 'min' | 'max' | 'step' | 'role'
> {
  /** `null` is an empty input. */
  value?: number | null;
  defaultValue?: number | null;
  onValueChange?: (value: number | null) => void;
  /** The input changes a number outside of the limits when the user leaves it. */
  min?: number;
  max?: number;
  step?: number;
  /** How the number looks, for example `{ style: 'currency', currency: 'EUR' }`. A form gets the plain number. */
  format?: Omit<Intl.NumberFormatOptions, 'notation' | 'compactDisplay' | 'currencySign'>;
  /** The language of the format. Without it, the browser selects the language. */
  locale?: string;
  increaseLabel?: string;
  decreaseLabel?: string;
}

/** A number with two step buttons. The arrow keys and the page keys also change it. */
export const NumberInput = withRef(function NumberInput(
  {
    value,
    defaultValue = null,
    onValueChange,
    min,
    max,
    step = 1,
    format,
    locale,
    increaseLabel,
    decreaseLabel,
    name,
    disabled,
    readOnly,
    className,
    onChange,
    onBlur,
    onKeyDown,
    ...rest
  }: NumberInputProps,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  const words = useWords();
  const input = useRef<HTMLInputElement>(null);
  useImperativeHandle<HTMLInputElement | null, HTMLInputElement | null>(ref, () => input.current);
  // What the user types, until the input can show it as a number.
  const [draft, setDraft] = useState<string | null>(null);
  const [current, setCurrent] = useFormValue(input, value, defaultValue, onValueChange, () => {
    setDraft(null);
  });
  // The server does not know the language of the browser, so the first render has a fixed one.
  const started = useStarted();
  const numbers = numberText(locale ?? (started ? undefined : 'en-US'), format);
  const locked = disabled || readOnly;

  const change = (next: number | null): void => {
    if (next !== current) setCurrent(next);
  };
  /** The number of the draft, as the input will show it. */
  const typed = (): number | null => {
    const next = draft === null ? current : numbers.read(draft);
    if (next === undefined) return current;
    if (next === null || draft === null) return next;
    return clamp(numbers.read(numbers.write(next)) ?? next, min, max);
  };
  const settle = (): void => {
    if (draft === null) return;
    setDraft(null);
    change(typed());
  };
  const move = (count: number): void => {
    if (locked) return;
    const from = typed();
    setDraft(null);
    if (from === null) {
      change(clamp(0, min, max));
      return;
    }
    // From a number between two steps, the first step goes to the nearest one.
    const start = min ?? 0;
    const at = (from - start) / step;
    const near = Math.round(at);
    const whole = Math.abs(at - near) < 1e-9 ? near : count > 0 ? Math.floor(at) : Math.ceil(at);
    change(clamp(atStep(start, step, whole + count), min, max));
  };

  return (
    <Frame className={className}>
      <input
        autoComplete="off"
        // The number keys of a phone have no minus.
        inputMode={min !== undefined && min >= 0 ? 'decimal' : undefined}
        {...rest}
        ref={input}
        {...useFieldControl(rest)}
        type="text"
        role="spinbutton"
        aria-valuenow={current ?? undefined}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuetext={current === null ? undefined : numbers.write(current)}
        value={draft ?? (current === null ? '' : numbers.write(current))}
        disabled={disabled}
        readOnly={readOnly}
        className="nd-input nd-number"
        onChange={(event) => {
          onChange?.(event);
          const text = event.currentTarget.value;
          setDraft(text);
          const next = numbers.read(text);
          if (next === null || (next !== undefined && next === clamp(next, min, max))) change(next);
        }}
        onBlur={(event) => {
          settle();
          onBlur?.(event);
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented) return;
          // Enter sends the form, so the number must be ready before that.
          if (event.key === 'Enter') settle();
          const count = moves[event.key];
          if (count === undefined) return;
          event.preventDefault();
          move(count);
        }}
      />
      {/* A keyboard has the arrow keys, so the buttons are not in the Tab order. */}
      <FrameButton
        label={decreaseLabel ?? words.decrease}
        tabIndex={-1}
        disabled={locked || (current !== null && min !== undefined && current <= min)}
        onMouseDown={keepFocus}
        onClick={() => {
          move(-1);
        }}
      >
        <MinusIcon />
      </FrameButton>
      <FrameButton
        label={increaseLabel ?? words.increase}
        tabIndex={-1}
        disabled={locked || (current !== null && max !== undefined && current >= max)}
        onMouseDown={keepFocus}
        onClick={() => {
          move(1);
        }}
      >
        <PlusIcon />
      </FrameButton>
      {name ? (
        <input type="hidden" name={name} form={rest.form} value={current ?? ''} disabled={disabled} />
      ) : null}
    </Frame>
  );
});

const moves: Partial<Record<string, number>> = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 };

function keepFocus(event: { preventDefault: () => void }): void {
  event.preventDefault();
}

interface NumberText {
  write: (value: number) => string;
  /** `null` for an empty text, and `undefined` for a text that is not a number. */
  read: (text: string) => number | null | undefined;
}

// It takes much longer to make a format than to use it.
const made = new Map<string, NumberText>();

function numberText(locale: string | undefined, format: Intl.NumberFormatOptions | undefined): NumberText {
  const key = JSON.stringify([locale, format]);
  const old = made.get(key);
  if (old) return old;
  const writer = new Intl.NumberFormat(locale, format ?? { maximumFractionDigits: 20 });
  // A language has its own digits and marks, for example "1.234,5" or "١٬٢٣٤٫٥".
  const plain = new Intl.NumberFormat(locale, {
    numberingSystem: writer.resolvedOptions().numberingSystem,
    useGrouping: true,
  });
  const digits = [...Array(10).keys()].map((digit) => plain.format(digit));
  const marks = plain.formatToParts(1234567.8);
  const mark = (type: string): string => marks.find((part) => part.type === type)?.value ?? '';
  const decimal = mark('decimal') || '.';
  const group = mark('group') || ' ';
  const text: NumberText = {
    write: (value) => writer.format(value),
    read: (source) => {
      if (source.trim() === '') return null;
      let clean = source.replaceAll(/[\s\p{Cf}]/gu, '').replaceAll(group, '');
      for (const [digit, own] of digits.entries()) clean = clean.replaceAll(own, String(digit));
      const [, before = '', number, after = ''] =
        /^(\D*?)(\d+\.?\d*|\.\d+)(\D*)$/.exec(clean.replaceAll(decimal, '.')) ?? [];
      if (number === undefined) return undefined;
      const sign = /[-\u2212\u2013]/.test(before + after) ? -1 : 1;
      if (format?.style !== 'percent') return sign * Number(number);
      return sign * Number(`${number}e-2`);
    },
  };
  made.set(key, text);
  return text;
}
