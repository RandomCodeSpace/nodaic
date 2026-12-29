import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import type { Gap } from './gap.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface StackProps extends NativeProps<'div'> {
  direction?: 'column' | 'row';
  gap?: Gap;
  /** The space between the edge and the parts. */
  padding?: Gap;
  /** The position across the line. A row puts its items in the middle, a column stretches them. */
  align?: 'start' | 'center' | 'end' | 'stretch' | 'baseline';
  /** The position along the line. */
  justify?: 'start' | 'center' | 'end' | 'between';
  /** Items that have no room go to the next line. */
  wrap?: boolean;
}

/** Parts in a column or in a row, with the same space between them. */
export const Stack = withRef(function Stack(
  { direction = 'column', gap = 'm', padding, align, justify, wrap = false, className, ...rest }: StackProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <div
      {...rest}
      ref={ref}
      className={cx('nd-stack', className)}
      data-direction={direction}
      data-gap={gap}
      data-padding={padding}
      data-align={align}
      data-justify={justify}
      data-wrap={wrap || undefined}
    />
  );
});
