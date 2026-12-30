'use client';

import type { ForwardedRef, ReactElement } from 'react';
import type { Name, Valued } from './closed-types.ts';
import { cx } from './cx.ts';
import { ChoiceGroup, type ChoiceGroupBase } from './radio-group.tsx';
import { withRef } from './with-ref.ts';

export type ColorChoiceOption<Value extends string = string, Label extends string = string> = {
  value: Value;
  /** The name of the color, for example "Blue". A screen reader reads it, and it shows at the pointer. */
  label: Name<Label>;
  disabled?: boolean;
} & (
  | {
      /** A color of data of the look. It is right in each look and scheme. */
      series: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
      color?: never;
    }
  | {
      /** A color of your own, for example `#1b51a5`. */
      color: `#${string}`;
      series?: never;
    }
);

interface ColorChoiceBase<Value extends string, Label extends string> extends Omit<
  ChoiceGroupBase<Value>,
  'options'
> {
  options: readonly ColorChoiceOption<Value, Label>[];
}

export type ColorChoiceProps<Value extends string = string, Label extends string = string> = ColorChoiceBase<
  Value,
  Label
> &
  Valued<NoInfer<Value>>;

/** One color from a few given ones, as round marks in a row. For a free color, use `ColorInput`. */
export const ColorChoice = withRef(function ColorChoice<Value extends string, Label extends string>(
  { options, className, ...rest }: ColorChoiceProps<Value, Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <ChoiceGroup
      {...rest}
      ref={ref}
      className={cx('nd-color-choice', className)}
      optionClass="nd-color-option nd"
      inputClass="nd-color-radio nd"
      options={options.map(({ value, label, series, color, disabled }) => ({
        value,
        disabled,
        label: (
          <span className="nd-color-mark nd" title={label} data-series={series}>
            {/* The color is an SVG attribute. A strict content policy blocks a style attribute. */}
            {color === undefined ? null : (
              <svg className="nd-part nd" width="100%" height="100%" aria-hidden="true" focusable="false">
                <rect width="100%" height="100%" fill={color} />
              </svg>
            )}
            <span className="nd-hidden nd">{label}</span>
          </span>
        ),
      }))}
    />
  );
});
