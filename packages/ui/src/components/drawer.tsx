'use client';

import { type ForwardedRef } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';
import { DialogFrame, type DialogFrameProps } from './dialog-frame.tsx';
import { withRef } from './with-ref.ts';

export type DrawerProps<Heading extends ReactNode = ReactNode> = DialogFrameProps<Heading>;

/** A panel at the end of the window. On a narrow screen it is at the bottom. */
export const Drawer = withRef(function Drawer<Heading extends ReactNode>(
  { className, ...rest }: DrawerProps<Heading>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return <DialogFrame {...rest} ref={ref} className={cx('nd-drawer', className)} />;
});
