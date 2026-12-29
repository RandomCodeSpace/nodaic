import { type ForwardedRef } from 'react';
import type { ComponentProps, ReactElement } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';

/** A key of the keyboard. */
export const Kbd = withRef(function Kbd(
  { className, ...rest }: ComponentProps<'kbd'>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  return <kbd {...rest} ref={ref} className={cx('nd-kbd', className)} />;
});
