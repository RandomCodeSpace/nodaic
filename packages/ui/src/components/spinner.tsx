import { type ForwardedRef } from 'react';
import type { ReactElement } from 'react';
import { cx } from './cx.ts';
import { tones, type Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface SpinnerProps extends Omit<NativeProps<'span'>, 'children'> {
  /** What the user waits for. Leave it out only if a text beside the spinner says the same. */
  label?: string;
  /** The state that it shows, for example `info` for "it runs". Without it, it has the color of the text around it. */
  tone?: Tone;
}

/** A turning ring for a wait of an unknown length. If you know the length, use `Progress`. */
export const Spinner = withRef(function Spinner(
  { label, tone, className, ...rest }: SpinnerProps,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const name = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <span
      {...name}
      {...rest}
      ref={ref}
      data-tone={tones.find((one) => one === tone)}
      className={cx('nd-spinner', className)}
    />
  );
});
