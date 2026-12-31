import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import { toneOf, type Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface DotProps extends Omit<NativeProps<'span'>, 'children'> {
  tone?: Tone;
  /** The state in words. Leave it out only if a text beside the dot says the same. */
  label?: string;
}

/**
 * A state, as a small mark that always stands still. With the tone `work` it is the point of a `Spinner`, for each place where
 * many things can run at the same time. The color is never the only sign, so give a `label` or a text.
 */
export const Dot = withRef(function Dot(
  { tone = 'neutral', label, className, ...rest }: DotProps,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const name = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <span
      {...name}
      {...rest}
      ref={ref}
      className={cx('nd-dot', className)}
      data-tone={toneOf(tone, 'neutral')}
    />
  );
});
