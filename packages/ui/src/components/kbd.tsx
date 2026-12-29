import { type ForwardedRef } from 'react';
import type { ReactElement } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

/** A key of the keyboard. */
export const Kbd = withRef(function Kbd(
  { className, ...rest }: NativeProps<'kbd'>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  return <kbd {...rest} ref={ref} className={cx('nd-kbd', className)} />;
});
