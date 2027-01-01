import type { ForwardedRef, ReactElement } from 'react';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';
import { ScrollMark } from './use-scroll-mark.ts';
import { ScrollMore, type MoreBelow } from './scroll-more.tsx';
export interface ScrollAreaProps<Label extends string = string> extends NativeProps<'section'> {
  /** The name of the area, for a screen reader. */
  label: Name<Label>;
  /** No surface of its own: a soft edge says that there is more, and it is right on each color. */
  fade?: boolean;
  /**
   * Says "More below" at the lower edge while something is there, or your words. A press goes on by one view. A box around the
   * area with a color of its own must set `--nd-surface`.
   */
  more?: MoreBelow;
}
export const ScrollArea = withRef(function ScrollArea<Label extends string>(
  { label, fade = false, more = false, className, children, ...rest }: ScrollAreaProps<Label>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  return (
    <section
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- allow keyboard scrolling
      tabIndex={0}
      aria-label={label}
      {...rest}
      ref={ref}
      className={cx(fade ? 'nd-scroll-area nd-scroll-fade' : 'nd-scroll-area', className)}
      data-fade={fade ? '' : undefined}
    >
      {children}
      {more ? <ScrollMore text={more} /> : null}
      <ScrollMark />
    </section>
  );
});
