import type { ComponentProps, ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';

/** Gives a long text its styles: plain HTML, for example from Markdown. */
export const Prose = withRef(function Prose(
  { className, ...rest }: ComponentProps<'div'>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return <div {...rest} ref={ref} className={cx('nd-prose', className)} />;
});
