'use client';

import type { ForwardedRef, ReactElement } from 'react';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { withRef } from './with-ref.ts';

export interface PaneProps<Label extends string = string> extends Omit<NativeProps<'aside'>, 'aria-label'> {
  /** The name of the column for a screen reader. */
  label: Name<Label>;
  /** The side of the content where the column stands. The line between them is on the other side. */
  side?: 'start' | 'end';
}

/**
 * A column beside the content of a page that is always there, for example with facts about it. It has the ground of the
 * sidebar and the panel of a `Workspace`, for all that is in it. Your layout gives its width.
 */
export const Pane = withRef(function Pane<Label extends string>(
  { label, side = 'end', className, ...rest }: PaneProps<Label>,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  useScrollMark();
  return (
    <aside
      {...rest}
      ref={ref}
      aria-label={label}
      className={cx('nd-side-pane', className)}
      data-side={side === 'start' ? 'start' : undefined}
    />
  );
});
