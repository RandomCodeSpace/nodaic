import { type ForwardedRef } from 'react';
import type { ReactElement } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface KbdProps extends NativeProps<'kbd'> {
  /** For a line of hints, for example below a list: small, flat and dim. */
  quiet?: boolean;
}

/** A key of the keyboard. */
export const Kbd = withRef(function Kbd(
  { quiet = false, className, ...rest }: KbdProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  return <kbd {...rest} ref={ref} className={cx('nd-kbd', className)} data-quiet={quiet ? '' : undefined} />;
});
