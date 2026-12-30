'use client';

import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import type { Name, Valued } from './closed-types.ts';
import { cx } from './cx.ts';
import { icon } from './icon.tsx';
import { MarkChoice } from './mark-choice.tsx';
import type { ChoiceGroupBase } from './radio-group.tsx';
import { withRef } from './with-ref.ts';

/** Only the empty value, also if the values are known only while the program runs. */
type Empty<Value extends string> = string extends Value ? '' : Value extends '' ? Value : never;

export type IconChoiceOption<Value extends string = string, Label extends string = string> = {
  /** The name of the icon, for example "Rocket". A screen reader reads it, and it shows at the pointer. */
  label: Name<Label>;
  disabled?: boolean;
} & (
  | {
      value: Value;
      /** A drawing of any library. It gets 20 px, and the color of the text. */
      icon: ReactNode;
      text?: never;
    }
  | {
      value: Value;
      /** One emoji, or one or two letters. */
      text: string;
      icon?: never;
    }
  | {
      /** No icon. It has a mark of its own. */
      value: Empty<Value>;
      icon?: never;
      text?: never;
    }
);

interface IconChoiceBase<Value extends string, Label extends string> extends Omit<
  ChoiceGroupBase<Value>,
  'options'
> {
  options: readonly IconChoiceOption<Value, Label>[];
  /** The chosen icon has this color of data, for example the one of a `ColorChoice` beside it. */
  series?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | undefined;
}

export type IconChoiceProps<Value extends string = string, Label extends string = string> = IconChoiceBase<
  Value,
  Label
> &
  Valued<NoInfer<Value>>;

const NoIcon = icon('NoIcon', 'M13.5 8a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0zM4.1 4.1l7.8 7.8');
const emoji = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

/** One icon from a few given ones, as round marks in a grid. It is the partner of `ColorChoice`. */
export const IconChoice = withRef(function IconChoice<Value extends string, Label extends string>(
  { options, series, className, ...rest }: IconChoiceProps<Value, Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <MarkChoice
      {...rest}
      ref={ref}
      className={cx('nd-icon-choice', className)}
      listClass="nd-icon-choice-list nd"
      data-series={series}
      options={options.map(({ value, label, icon: drawing, text, disabled }) => ({
        // The empty value is one of the values too.
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- see above
        value: value as Value,
        label,
        disabled,
        face: (
          <span
            className="nd-icon-mark nd"
            aria-hidden="true"
            data-text={text === undefined ? undefined : emoji.test(text) ? 'emoji' : 'letters'}
          >
            {drawing ?? text ?? <NoIcon />}
          </span>
        ),
      }))}
    />
  );
});
