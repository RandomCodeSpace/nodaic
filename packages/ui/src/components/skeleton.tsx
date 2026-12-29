import { type ForwardedRef } from 'react';
import type { ReactElement } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface SkeletonProps extends Omit<NativeProps<'div'>, 'children'> {
  /** The number of lines of text that come. */
  lines?: number;
  /** `row` has the height of a `Row`, for a list that comes. */
  size?: 'text' | 'row';
  /** Shows after 0.3 seconds, so that a short wait shows nothing. */
  late?: boolean;
}

/**
 * The form of content that is not there yet. A screen reader does not see it, so give the part
 * around it `aria-busy`.
 */
export const Skeleton = withRef(function Skeleton(
  { lines = 1, size = 'text', late = false, className, ...rest }: SkeletonProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <div
      {...rest}
      ref={ref}
      aria-hidden="true"
      className={cx('nd-skeleton', className)}
      data-size={size === 'row' ? 'row' : undefined}
      data-late={late ? '' : undefined}
    >
      {Array.from({ length: lines }, (_, line) => (
        <span className="nd-part nd" key={line} />
      ))}
    </div>
  );
});
