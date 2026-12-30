'use client';

import { Dialog } from '@base-ui/react/dialog';
import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import type { PopupAnchor } from './anchor.ts';
import { IconButton } from './button.tsx';
import type { Named, OpenableWindow } from './closed-types.ts';
import { cx } from './cx.ts';
import { CloseIcon } from './icons.tsx';
import type { NativeProps } from './native-props.ts';
import type { BackClosing, Closing, FinalFocus, InitialFocus, Part } from './popup.ts';
import { ScrollBody } from './scroll-body.tsx';
import { useWindow, Window } from './window.tsx';
import type { followPull, standBeside } from './window-place.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface FrameParts extends Omit<NativeProps<'div'>, 'title' | 'aria-label'>, BackClosing {
  /** One or two sentences below the title. */
  description?: ReactNode;
  /** Stays above the content that scrolls, for example a search field for the list below it. */
  before?: ReactNode;
  /** The buttons at the bottom. `DialogClose` is a button that closes. */
  actions?: ReactNode;
}

export type DialogFrameProps<
  Heading extends ReactNode = ReactNode,
  Label extends string = string,
> = FrameParts & Named<Heading, Label> & OpenableWindow<ReactElement> & Closing & InitialFocus & FinalFocus;

interface FrameProps extends FrameParts, Omit<Part, 'closeOnBack'>, InitialFocus, FinalFocus {
  kind: 'dialog' | 'drawer' | 'reader';
  title?: ReactNode;
  'aria-label'?: string | undefined;
  trigger?: ReactElement | undefined;
  anchor?: PopupAnchor | null | undefined;
  stand?: typeof standBeside;
  pull?: typeof followPull;
}

/** What a dialog, a drawer and a reader share. On a phone, all of them stand at the bottom. */
export const DialogFrame = withRef(function DialogFrame(
  {
    kind,
    title,
    description,
    before,
    actions,
    open,
    defaultOpen,
    onOpenChange,
    onClosed,
    closeOnBack,
    className,
    children,
    ...rest
  }: FrameProps,
  ref: ForwardedRef<HTMLDivElement>,
) {
  const state = useWindow({ open, defaultOpen, onOpenChange, onClosed, closeOnBack });
  const words = useWords();
  return (
    <Window
      {...rest}
      ref={ref}
      kind={kind}
      state={state}
      className={cx(title ? 'nd-sheet' : 'nd-sheet nd-modal-bare', className)}
    >
      {kind === 'dialog' ? null : <div className="nd-modal-handle nd" aria-hidden="true" />}
      {title ? <Dialog.Title className="nd-modal-title nd">{title}</Dialog.Title> : null}
      {description ? (
        <Dialog.Description className="nd-modal-description nd">{description}</Dialog.Description>
      ) : null}
      {before ? <div className="nd-modal-before nd">{before}</div> : null}
      {children ? <ScrollBody className="nd-modal-body nd">{children}</ScrollBody> : null}
      {actions ? <div className="nd-modal-actions nd">{actions}</div> : null}
      {/* It is last, so that the focus starts in the content. */}
      <Dialog.Close
        render={
          <IconButton label={words.close} className="nd-modal-close nd">
            <CloseIcon />
          </IconButton>
        }
      />
    </Window>
  );
});
