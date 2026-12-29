import { type ForwardedRef } from 'react';
import type { ReactElement } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface SpinnerProps extends Omit<NativeProps<'span'>, 'children'> {
  /** What the user waits for. Leave it out only if a text beside the spinner says the same. */
  label?: string;
}

/** A turning ring for a wait of an unknown length. If you know the length, use `Progress`. */
export const Spinner = withRef(function Spinner(
  { label, className, ...rest }: SpinnerProps,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const name = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return <span {...name} {...rest} ref={ref} className={cx('nd-spinner', className)} />;
});
