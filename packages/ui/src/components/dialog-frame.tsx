'use client';

import { Dialog } from '@base-ui/react/dialog';
import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import type { PopupAnchor } from './anchor.ts';
import { CloseButton } from './close-button.tsx';
import type { ChoiceHint } from './choices.tsx';
import type { Name, OpenableWindow, Title } from './closed-types.ts';
import { cx } from './cx.ts';
import { firstFocus } from './first-focus.ts';
import { KeyHints } from './key-hints.tsx';
import type { NativeProps } from './native-props.ts';
import type { BackClosing, Closing, FinalFocus, InitialFocus, Part } from './popup.ts';
import { ScrollBody } from './scroll-body.tsx';
import type { MoreBelow } from './scroll-more.tsx';
import { WindowHead } from './window-head.tsx';
import { useWindow, Window, type Stand, type Shade } from './window.tsx';
import type { followPull } from './window-place.ts';
import { withRef } from './with-ref.ts';

export interface FrameParts extends Omit<NativeProps<'div'>, 'title' | 'aria-label'>, BackClosing {
  /** One or two sentences below the title. */
  description?: ReactNode;
  /** Stays above the content that scrolls, for example a search field for the list below it. */
  before?: ReactNode;
  /** The buttons at the bottom. `DialogClose` is a button that closes. */
  actions?: ReactNode;
  /** The keys that work in the window, as a quiet line at the bottom. A touch screen does not show them. */
  hints?: readonly ChoiceHint[];
  /** Says "More below" at the lower edge of the content while something is there, or your words. A press goes on. */
  more?: MoreBelow;
}

/** The name of a window: a title, or `aria-label` for a screen reader only. Only a title has something beside it. */
export type FrameName<Heading extends ReactNode, Label extends string> =
  | { title?: never; aside?: never; 'aria-label': Name<Label> }
  | {
      /** The name, at the top. Without a title, `aria-label` is necessary. */
      title: Title<Heading>;
      /**
       * Something small at the end of the head, before the close button, for example a count or a meter. Without room beside
       * the title, it is below the title.
       */
      aside?: ReactNode;
      'aria-label'?: never;
    };

export type DialogFrameProps<
  Heading extends ReactNode = ReactNode,
  Label extends string = string,
> = FrameParts &
  FrameName<Heading, Label> &
  OpenableWindow<ReactElement> &
  Closing &
  InitialFocus &
  FinalFocus;

interface FrameProps extends FrameParts, Omit<Part, 'closeOnBack'>, InitialFocus, FinalFocus {
  kind: 'dialog' | 'drawer' | 'reader';
  title?: ReactNode;
  aside?: ReactNode;
  'aria-label'?: string | undefined;
  trigger?: ReactElement | undefined;
  anchor?: PopupAnchor | null | undefined;
  stand?: Stand;
  pull?: typeof followPull;
  shade?: Shade | undefined;
}

/** What a dialog, a drawer and a reader share. On a phone, all of them stand at the bottom. */
export const DialogFrame = withRef(function DialogFrame(
  {
    kind,
    title,
    aside,
    description,
    before,
    actions,
    hints,
    more,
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
  const heading = title ? <Dialog.Title className="nd-modal-title nd">{title}</Dialog.Title> : null;
  return (
    <Window
      {...rest}
      ref={ref}
      kind={kind}
      first={firstFocus}
      state={state}
      className={cx(title ? 'nd-sheet' : 'nd-sheet nd-modal-bare', className)}
    >
      {kind === 'dialog' ? null : <div className="nd-modal-handle nd" aria-hidden="true" />}
      <WindowHead title={heading} aside={aside} />
      {description ? (
        <Dialog.Description className="nd-modal-description nd">{description}</Dialog.Description>
      ) : null}
      {before ? <div className="nd-modal-before nd">{before}</div> : null}
      {children ? (
        <ScrollBody className="nd-modal-body nd" more={more}>
          {children}
        </ScrollBody>
      ) : null}
      {actions || hints?.length ? (
        <div className="nd-modal-actions nd" data-hints={actions ? undefined : ''}>
          {hints?.length ? <Hints hints={hints} /> : null}
          {actions}
        </div>
      ) : null}
      {/* It is last, so that the focus starts in the content. */}
      <Dialog.Close render={<CloseButton className="nd-modal-close nd" />} />
    </Window>
  );
});

/** The keys of a window. A touch screen does not show them. */
export function Hints({ hints }: { hints: readonly ChoiceHint[] }): ReactElement {
  return (
    <div className="nd-modal-hints nd">
      <KeyHints hints={hints} />
    </div>
  );
}
