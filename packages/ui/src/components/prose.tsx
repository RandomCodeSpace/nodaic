import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

/** Gives a long text its styles: plain HTML, for example from Markdown. */
export const Prose = withRef(function Prose(
  { className, ...rest }: NativeProps<'div'>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return <div {...rest} ref={ref} className={cx('nd-prose', className)} />;
});
