'use client';

import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import type { PopupAnchor } from './anchor.ts';
import type { Anchored } from './closed-types.ts';
import { cx } from './cx.ts';
import { DialogFrame, type FrameName, type FrameParts } from './dialog-frame.tsx';
import type { Closing, FinalFocus, InitialFocus } from './popup.ts';
import { followPull, standBeside } from './window-place.ts';
import { withRef } from './with-ref.ts';

export type ReaderProps<Heading extends ReactNode = ReactNode, Label extends string = string> = FrameParts &
  FrameName<Heading, Label> &
  Closing &
  InitialFocus &
  FinalFocus &
  Anchored<PopupAnchor> &
  ReaderAnchor;

interface ReaderAnchor {
  /** The shade does not cover the anchor, so that the user sees which row it is. */
  showAnchor?: boolean;
}

/** The shade has a hole at the anchor. */
const standBright: typeof standBeside = (popup, anchor, as) =>
  standBeside(popup, anchor, as, { bright: true });

/**
 * The details of one row, in a window below or above it. On a phone, it is at the bottom, and if the user cannot see the
 * row, it is in the middle.
 */
export const Reader = withRef(function Reader<Heading extends ReactNode, Label extends string>(
  { showAnchor = false, className, ...rest }: ReaderProps<Heading, Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return (
    <DialogFrame
      {...rest}
      kind="reader"
      stand={showAnchor ? standBright : standBeside}
      pull={followPull}
      ref={ref}
      className={cx('nd-reader', className)}
    />
  );
});
