import { type ForwardedRef } from 'react';
import type { ReactElement } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

type Form =
  | {
      /** The number of lines of text that come. */
      lines?: number;
      /**
       * `row` has the height of a `Row`, for a list that comes. `block` fills its place, for a picture or a card that comes:
       * give the height with `className`.
       */
      size?: 'text';
      tile?: never;
    }
  | {
      lines?: number;
      size: 'row';
      /** Each row has a `Tile` and two lines at the place that they have in `Rows`, so nothing moves when these come. */
      tile?: boolean;
    }
  | { size: 'block'; lines?: never; tile?: never };

interface SkeletonBase extends Omit<NativeProps<'div'>, 'children'> {
  /** Shows after 0.3 seconds, so that a short wait shows nothing. */
  late?: boolean;
}

export type SkeletonProps = SkeletonBase & Form;

/**
 * The form of content that is not there yet. A screen reader does not see it, so give the part
 * around it `aria-busy`.
 */
export const Skeleton = withRef(function Skeleton(
  { lines = 1, size = 'text', tile = false, late = false, className, ...rest }: SkeletonProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <div
      {...rest}
      ref={ref}
      aria-hidden="true"
      className={cx('nd-skeleton', className)}
      data-size={size === 'row' || size === 'block' ? size : undefined}
      data-late={late ? '' : undefined}
      data-tile={tile ? '' : undefined}
    >
      {Array.from({ length: size === 'block' ? 1 : lines }, (_, line) =>
        tile ? (
          <span className="nd-skeleton-row nd" key={line}>
            <span className="nd-skeleton-line nd" />
            <span className="nd-skeleton-line nd" />
            <span className="nd-skeleton-line nd" />
          </span>
        ) : (
          <span className="nd-skeleton-line nd" key={line} />
        ),
      )}
    </div>
  );
});
