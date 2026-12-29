'use client';

import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';
import { DialogFrame, type DialogFrameProps } from './dialog-frame.tsx';
import { followPull } from './window-place.ts';
import { withRef } from './with-ref.ts';

export type DrawerProps<
  Heading extends ReactNode = ReactNode,
  Label extends string = string,
> = DialogFrameProps<Heading, Label>;

/** A panel at the end of the window. On a phone, it is at the bottom, and a pull down closes it. */
export const Drawer = withRef(function Drawer<Heading extends ReactNode, Label extends string>(
  { className, ...rest }: DrawerProps<Heading, Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <DialogFrame {...rest} kind="drawer" pull={followPull} ref={ref} className={cx('nd-drawer', className)} />
  );
});
