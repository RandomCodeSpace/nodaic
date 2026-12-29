'use client';

import {
  useImperativeHandle,
  useRef,
  useState,
  type ComponentProps,
  type ForwardedRef,
  type ReactElement,
} from 'react';
import { cx } from './cx.ts';
import { useFieldControl } from './field.tsx';
import { Frame } from './input-group.tsx';
import { useFormValue } from './use-form-value.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface ColorOption {
  /** Six hex digits, for example `#1b51a5`. */
  value: string;
  /** The name of the color. A person who cannot see the color needs it. */
  label: string;
}

export interface ColorInputProps extends Omit<
  ComponentProps<'input'>,
  'type' | 'value' | 'defaultValue' | 'pattern'
> {
  /** Six hex digits, for example `#1b51a5`, or an empty text. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Colors that the user can select with one press. */
  options?: readonly ColorOption[];
  /** The name of the button that opens the color picker of the browser. */
  pickerLabel?: string;
}

/** A color as a hex value. The user can type it, select it in the picker or take one of the `options`. */
export const ColorInput = withRef(function ColorInput(
  {
    value,
    defaultValue = '',
    onValueChange,
    options,
    pickerLabel,
    disabled,
    readOnly,
    className,
    onChange,
    onBlur,
    onKeyDown,
    ...rest
  }: ColorInputProps,
  ref: ForwardedRef<HTMLInputElement>,
): ReactElement {
  const words = useWords();
  const input = useRef<HTMLInputElement>(null);
  useImperativeHandle<HTMLInputElement | null, HTMLInputElement | null>(ref, () => input.current);
  const [draft, setDraft] = useState<string | null>(null);
  const [current, setCurrent] = useFormValue(input, value, defaultValue, onValueChange, () => {
    setDraft(null);
  });
  const locked = disabled || readOnly;
  const change = (next: string): void => {
    if (next !== current) setCurrent(next);
  };
  const pick = (next: string): void => {
    setDraft(null);
    change(next.toLowerCase());
  };
  const known = readColor(current);
  return (
    <div className={cx('nd-color', className)}>
      <Frame>
        <span className="nd-color-well" data-empty={!known || undefined}>
          <input
            type="color"
            aria-label={pickerLabel ?? words.openColorPicker}
            title={pickerLabel ?? words.openColorPicker}
            value={known || '#ffffff'}
            disabled={locked}
            onChange={(event) => {
              pick(event.currentTarget.value);
            }}
          />
        </span>
        <input
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          {...rest}
          ref={input}
          {...useFieldControl(rest)}
          type="text"
          // A hex value is never written from right to left.
          dir="ltr"
          pattern="#?([0-9a-fA-F]{3}){1,2}"
          value={draft ?? current}
          disabled={disabled}
          readOnly={readOnly}
          className="nd-input nd-color-text"
          onChange={(event) => {
            onChange?.(event);
            const text = event.currentTarget.value;
            setDraft(text);
            // Three digits can be the start of six, so they count only when the user leaves the input.
            const next = readColor(text);
            if (next === '' || (next && text.trim().length > 5)) change(next);
          }}
          onBlur={(event) => {
            if (draft !== null) pick(readColor(draft) ?? current);
            onBlur?.(event);
          }}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            // Enter sends the form. A wrong text stays, so that the browser can show the fault.
            const next = event.key === 'Enter' && draft !== null ? readColor(draft) : undefined;
            if (next !== undefined) pick(next);
          }}
        />
      </Frame>
      {options?.length ? (
        <div className="nd-swatches">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              className="nd-swatch"
              title={option.label}
              aria-label={option.label}
              aria-pressed={option.value.toLowerCase() === current.toLowerCase()}
              disabled={locked}
              onClick={() => {
                pick(option.value);
              }}
            >
              {/* The color is an SVG attribute. A strict content policy blocks a style attribute. */}
              <svg width="100%" height="100%" aria-hidden="true" focusable="false">
                <rect width="100%" height="100%" fill={option.value} />
              </svg>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
});

/** Six digits with a `#`, an empty text, or `undefined` if the text is not a color. */
function readColor(text: string): string | undefined {
  const digits = text.trim().replace(/^#/, '').toLowerCase();
  if (digits === '') return '';
  if (/^[\da-f]{6}$/.test(digits)) return `#${digits}`;
  if (/^[\da-f]{3}$/.test(digits)) return `#${digits.replaceAll(/./g, '$&$&')}`;
  return undefined;
}
