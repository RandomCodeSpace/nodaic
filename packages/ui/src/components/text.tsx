import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import type { Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface TextProps extends NativeProps<'p'> {
  as?: 'p' | 'span' | 'div';
  /** Without it, the size is the size of the text around it. */
  size?: 'xs' | 's' | 'm' | 'l';
  /** `neutral` is quiet text. */
  tone?: Tone;
  strong?: boolean;
  /** Digits of one width, for numbers in a column or numbers that change. */
  numeric?: boolean;
  /** The most lines to show. The text that has no room ends with an ellipsis. */
  lines?: 1 | 2 | 3 | 4 | 5;
}

export const Text = withRef(function Text(
  { as = 'p', size, tone, strong = false, numeric = false, lines, className, ...rest }: TextProps,
  ref: ForwardedRef<HTMLParagraphElement>,
): ReactElement {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the three elements have the same attributes
  const Element = as as 'p';
  return (
    <Element
      {...rest}
      ref={ref}
      className={cx('nd-text', className)}
      data-size={size}
      data-tone={tone}
      data-strong={strong || undefined}
      data-numeric={numeric || undefined}
      data-lines={lines}
    />
  );
});
