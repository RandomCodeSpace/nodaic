import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import type { Gap } from './gap.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface GridProps extends NativeProps<'div'> {
  /** The smallest width of a column. The grid makes as many columns as fit. */
  min?: 'xs' | 's' | 'm' | 'l';
  gap?: Gap;
  /** The space between the edge and the parts. */
  padding?: Gap;
}

/** Columns of the same width. It needs no breakpoints. */
export const Grid = withRef(function Grid(
  { min = 's', gap = 'm', padding, className, ...rest }: GridProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <div
      {...rest}
      ref={ref}
      className={cx('nd-grid', className)}
      data-min={min}
      data-gap={gap}
      data-padding={padding}
    />
  );
});
