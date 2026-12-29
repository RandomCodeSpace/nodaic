import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

/** A name or a value of a program, in a line of text. */
export const Code = withRef(function Code(
  { className, ...rest }: NativeProps<'code'>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  return <code {...rest} ref={ref} className={cx('nd-code', className)} />;
});
