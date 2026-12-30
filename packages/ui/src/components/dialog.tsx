'use client';

import { type ForwardedRef } from 'react';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import type { ReactElement, ReactNode } from 'react';
import { Button, type ButtonProps } from './button.tsx';
import { cx } from './cx.ts';
import { DialogFrame, type DialogFrameProps } from './dialog-frame.tsx';
import { withRef } from './with-ref.ts';

interface DialogSize {
  /**
   * The width. `full` takes almost the complete window, for a drawing. `content` is as wide as the content, for a picture
   * with a size of its own.
   */
  size?: 'small' | 'medium' | 'large' | 'full' | 'content';
}

export type DialogProps<
  Heading extends ReactNode = ReactNode,
  Label extends string = string,
> = DialogFrameProps<Heading, Label> & DialogSize;

/** A window above the page for one short task. The rest of the page waits. On a phone, it is at the bottom. */
export const Dialog = withRef(function Dialog<Heading extends ReactNode, Label extends string>(
  { size = 'medium', className, ...rest }: DialogProps<Heading, Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <DialogFrame {...rest} kind="dialog" ref={ref} className={cx('nd-dialog', className)} data-size={size} />
  );
});

/** A button that closes the `Dialog`, the `Drawer` or the `Reader` around it. */
export const DialogClose = withRef(function DialogClose(
  props: ButtonProps,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  return <BaseDialog.Close render={<Button {...props} ref={ref} />} />;
});
