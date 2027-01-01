'use client';

import { useRef, useState, type ForwardedRef, type ReactElement } from 'react';
import type { ValuedInput } from './closed-types.ts';
import { cx } from './cx.ts';
import { useFieldControl } from './field-context.ts';
import { useFormValue } from './use-form-value.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface PinInputBase extends Omit<
  NativeProps<'input'>,
  'type' | 'value' | 'defaultValue' | 'pattern' | 'minLength' | 'maxLength'
> {
  /** How many characters the code has. */
  length?: number;
  /** `any` also permits letters. */
  characters?: 'digits' | 'any';
  /** Runs when the user has given the last character. */
  onComplete?: (value: string) => void;
}

export type PinInputProps = PinInputBase & ValuedInput<string>;

/**
 * A one-time code. It is one input that covers the boxes. Thus paste, the code from a message and a
 * screen reader work as in each other input.
 */
export const PinInput = withRef(function PinInput(
  {
    length = 6,
    characters = 'digits',
    value,
    defaultValue = '',
    onValueChange,
    onComplete,
    className,
    onChange,
    onSelect,
    onBlur,
    ...rest
  }: PinInputProps,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  const input = useRef<HTMLInputElement>(null);
  const joinedRef = useJoinedRef(input, ref);
  const [current, setCurrent] = useFormValue(input, value, defaultValue, onValueChange);
  // The part of the code that the user has selected, or null without the focus.
  const [selection, setSelection] = useState<readonly [number, number] | null>(null);
  const isActive = (index: number): boolean => {
    if (!selection) return false;
    const [start, end] = selection;
    return start === end ? index === Math.min(current.length, length - 1) : index >= start && index < end;
  };
  return (
    <div className={cx('nd-pin', className)} dir="ltr">
      <input
        className="nd-part nd"
        autoComplete="one-time-code"
        inputMode={characters === 'digits' ? 'numeric' : 'text'}
        autoCapitalize="none"
        spellCheck={false}
        {...rest}
        ref={joinedRef}
        {...useFieldControl(rest)}
        type="text"
        // The browser stops a form with a part of a code.
        pattern={`.{${String(length)}}`}
        value={current}
        onChange={(event) => {
          onChange?.(event);
          const text = event.currentTarget.value;
          const next = text.replaceAll(characters === 'digits' ? /\D/g : /[\s-]/g, '').slice(0, length);
          if (next === current) return;
          setCurrent(next);
          if (next.length === length) onComplete?.(next);
        }}
        onSelect={(event) => {
          onSelect?.(event);
          const { selectionStart, selectionEnd, value: text } = event.currentTarget;
          const start = selectionStart ?? 0;
          const end = selectionEnd ?? 0;
          setSelection([start, end]);
          // The next character always goes into the first empty box.
          if (start === end && end < text.length) {
            event.currentTarget.setSelectionRange(text.length, text.length);
          }
        }}
        onBlur={(event) => {
          setSelection(null);
          onBlur?.(event);
        }}
      />
      {Array.from({ length }, (_, index) => (
        <span
          key={index}
          className="nd-pin-box nd"
          aria-hidden="true"
          data-active={isActive(index) || undefined}
        >
          {current[index]}
        </span>
      ))}
    </div>
  );
});
