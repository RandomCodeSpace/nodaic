import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

/** Text that only a screen reader gets. */
export const VisuallyHidden = withRef(function VisuallyHidden(
  { className, ...rest }: NativeProps<'span'>,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  return <span {...rest} ref={ref} className={cx('nd-hidden', className)} />;
});
