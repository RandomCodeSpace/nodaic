'use client';

import { useId, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface GroupProps<Heading extends string = string> extends NativeProps<'div'> {
  title: Name<Heading>;
  /** Things at the end of the title line, for example a `Tag`. */
  aside?: ReactNode;
  /** `large` is the title of a panel. */
  size?: 'medium' | 'large';
}

/** A titled part of the rail or of the panel. */
export const Group = withRef(function Group<Heading extends string>(
  { title, aside, size = 'medium', className, children, ...rest }: GroupProps<Heading>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  return (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a fieldset is for form controls, and a section is a landmark
      role="group"
      {...rest}
      ref={ref}
      aria-labelledby={id}
      className={cx('nd-group', className)}
      data-size={size}
    >
      <div className="nd-group-head">
        <h2 id={id} className={size === 'large' ? 'nd-group-title' : 'nd-rail-title'}>
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </div>
  );
});

/** Buttons in one line. In a panel, they stay at the bottom. */
export const Actions = withRef(function Actions(
  { className, ...rest }: NativeProps<'div'>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return <div {...rest} ref={ref} className={cx('nd-actions', className)} />;
});
