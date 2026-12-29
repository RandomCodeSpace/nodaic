'use client';

import { type ForwardedRef } from 'react';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import type { ReactElement, ReactNode } from 'react';
import { Button, type ButtonProps } from './button.tsx';
import { cx } from './cx.ts';
import { DialogFrame, type DialogFrameProps } from './dialog-frame.tsx';
import { withRef } from './with-ref.ts';

interface DialogSize {
  /** The width. */
  size?: 'small' | 'medium' | 'large';
}

export type DialogProps<Heading extends ReactNode = ReactNode> = DialogFrameProps<Heading> & DialogSize;

/** A window above the page for one short task. The rest of the page waits. */
export const Dialog = withRef(function Dialog<Heading extends ReactNode>(
  { size = 'medium', className, ...rest }: DialogProps<Heading>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return <DialogFrame {...rest} ref={ref} className={cx('nd-dialog', className)} data-size={size} />;
});

/** A button that closes the `Dialog` or the `Drawer` around it. */
export const DialogClose = withRef(function DialogClose(
  props: ButtonProps,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  return <BaseDialog.Close render={<Button {...props} ref={ref} />} />;
});
