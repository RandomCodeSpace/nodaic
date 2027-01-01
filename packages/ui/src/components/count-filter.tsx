'use client';

import { useState, type ForwardedRef, type ReactElement } from 'react';
import type { Name, Valued } from './closed-types.ts';
import { countText } from './count-text.ts';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { toneOrNone, type Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface CountOption<Value extends string = string, Label extends string = string> {
  value: Value;
  /** The word after the number, for example "running". */
  label: Name<Label>;
  count: number;
  /** A point in the color of this tone stands before the number. */
  tone?: Tone | undefined;
}

export type CountFilterProps<
  Value extends string = string,
  Label extends string = string,
  Own extends string = string,
> = Omit<NativeProps<'div'>, 'children' | 'defaultValue' | 'aria-label' | 'role'> & {
  /** What the counts filter, for a screen reader, for example "Show only". */
  label: Name<Own>;
  options: readonly CountOption<Value, Label>[];
  /** One is on, or none with `null`. */
} & Valued<NoInfer<Value> | null>;

/** Counts of a list in one line, for example "4 running, 3 failed". A press shows only these, and a second press shows all. */
export const CountFilter = withRef(function CountFilter<
  Value extends string,
  Label extends string,
  Own extends string,
>(
  {
    label,
    options,
    value,
    defaultValue = null,
    onValueChange,
    className,
    ...rest
  }: CountFilterProps<Value, Label, Own>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const { locale } = useWords();
  const [own, setOwn] = useState<Value | null>(defaultValue);
  const on = value === undefined ? own : value;
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` is for a form
    <div {...rest} ref={ref} role="group" aria-label={label} className={cx('nd-count-filter', className)}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="nd-count-press nd"
          // Safari gives the focus to a button only with a number.
          tabIndex={0}
          aria-pressed={option.value === on}
          data-tone={toneOrNone(option.tone)}
          onClick={() => {
            const next = option.value === on ? null : option.value;
            setOwn(next);
            onValueChange?.(next);
          }}
        >
          {/* The space is for a screen reader. */}
          <span className="nd-count-number nd">{countText(option.count, locale)}</span> {option.label}
        </button>
      ))}
    </div>
  );
});
