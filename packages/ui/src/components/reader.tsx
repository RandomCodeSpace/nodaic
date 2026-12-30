'use client';

import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import type { PopupAnchor } from './anchor.ts';
import type { Anchored } from './closed-types.ts';
import { cx } from './cx.ts';
import { DialogFrame, type FrameName, type FrameParts } from './dialog-frame.tsx';
import type { Closing, FinalFocus, InitialFocus } from './popup.ts';
import { readBeside } from './reader-place.ts';
import { followPull } from './window-place.ts';
import type { Stand } from './window.tsx';
import { withRef } from './with-ref.ts';

export type ReaderProps<Heading extends ReactNode = ReactNode, Label extends string = string> = FrameParts &
  FrameName<Heading, Label> &
  Closing &
  InitialFocus &
  FinalFocus &
  Anchored<PopupAnchor> &
  ReaderAnchor;

interface ReaderAnchor {
  /** The row stands above the shade, so that the user sees which one it is. With `false`, the shade covers it. */
  showAnchor?: boolean;
}

const standLifted: Stand = (popup, anchor) => readBeside(popup, anchor, true);
const standPlain: Stand = (popup, anchor) => readBeside(popup, anchor, false);

/**
 * The details of one row, in a window beside the list with this row. Without room there, it is below or above the row. On
 * a phone, it is at the bottom, and if the user cannot see the row, it is in the middle.
 */
export const Reader = withRef(function Reader<Heading extends ReactNode, Label extends string>(
  { showAnchor = true, className, ...rest }: ReaderProps<Heading, Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <DialogFrame
      {...rest}
      kind="reader"
      stand={showAnchor ? standLifted : standPlain}
      pull={followPull}
      ref={ref}
      className={cx('nd-reader', className)}
    />
  );
});
