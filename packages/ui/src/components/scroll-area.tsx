import type { ForwardedRef, ReactElement } from 'react';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';
export interface ScrollAreaProps<Label extends string = string> extends NativeProps<'section'> {
  /** The name of the area, for a screen reader. */
  label: Name<Label>;
  /** No surface of its own: a soft edge says that there is more, and it is right on each color. */
  fade?: boolean;
}
export const ScrollArea = withRef(function ScrollArea<Label extends string>(
  { label, fade = false, className, children, ...rest }: ScrollAreaProps<Label>,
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
      data-fade={fade ? '' : undefined}
    >
      {children}
    </section>
  );
});
