'use client';

import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import type { PopupAnchor } from './anchor.ts';
import type { Anchored, Named } from './closed-types.ts';
import { cx } from './cx.ts';
import { DialogFrame, type FrameParts } from './dialog-frame.tsx';
import type { Closing, FinalFocus, InitialFocus } from './popup.ts';
import { followPull, standBeside } from './window-place.ts';
import { withRef } from './with-ref.ts';

export type ReaderProps<Heading extends ReactNode = ReactNode, Label extends string = string> = FrameParts &
  Named<Heading, Label> &
  Closing &
  InitialFocus &
  FinalFocus &
  Anchored<PopupAnchor>;

/**
 * The details of one row, in a panel beside it. The row stays bright while the rest of the page is dim. On a phone, or if
 * the user cannot see the row, it is a normal window.
 */
export const Reader = withRef(function Reader<Heading extends ReactNode, Label extends string>(
  { className, ...rest }: ReaderProps<Heading, Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <DialogFrame
      {...rest}
      kind="reader"
      stand={standBeside}
      pull={followPull}
      ref={ref}
      className={cx('nd-reader', className)}
    />
  );
});
