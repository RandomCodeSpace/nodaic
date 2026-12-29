import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';
export interface ScrollAreaProps extends NativeProps<'section'> {
  /** The name of the area, for a screen reader. */
  label: string;
}
export const ScrollArea = withRef(function ScrollArea(
  { label, className, ...rest }: ScrollAreaProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  return (
    <section
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- allow keyboard scrolling
      tabIndex={0}
      aria-label={label}
      {...rest}
      ref={ref}
      className={cx('nd-scroll-area', className)}
    />
  );
});
