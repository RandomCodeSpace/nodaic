import { useId, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { cx } from './cx.ts';
import { given } from './given.ts';
import { Explained } from './info-tip.tsx';
import { oneOf } from './one-of.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface HeadingProps extends NativeProps<'h2'> {
  /** The place in the outline of the page: `h1` to `h6`. */
  level?: 1 | 2 | 3 | 4 | 5 | 6;
  /** The size on the screen. Without it, the level gives the size. `caption` is small and quiet. */
  size?: 'caption' | 's' | 'm' | 'l' | 'xl' | '2xl';
  /** What the words mean, in the tip of a small "i" after them. */
  info?: ReactNode;
}

const sizes = { 1: 'xl', 2: 'l', 3: 'm', 4: 's', 5: 's', 6: 's' } as const;

export const Heading = withRef(function Heading(
  { level = 2, size, info, className, children, ...rest }: HeadingProps,
  ref: ForwardedRef<HTMLHeadingElement>,
): ReactElement {
  const place = oneOf<keyof typeof sizes>(level, [1, 2, 3, 4, 5, 6], 2);
  const Level = `h${place}` as const;
  const id = useId();
  const hasInfo = given(info);
  return (
    <Level
      aria-labelledby={hasInfo ? id : undefined}
      {...rest}
      ref={ref}
      className={cx('nd-heading', className)}
      data-size={oneOf(size, ['caption', 's', 'm', 'l', 'xl', '2xl'], sizes[place])}
    >
      {hasInfo ? (
        <Explained id={id} info={info}>
          {children}
        </Explained>
      ) : (
        children
      )}
    </Level>
  );
});
