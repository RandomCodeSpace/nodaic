'use client';

import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import {
  createContext,
  useContext,
  useState,
  type Dispatch,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { Button, type ButtonProps } from './button.tsx';
import { CloseButton } from './close-button.tsx';
import type { Name, OpenableWindow } from './closed-types.ts';
import { cx } from './cx.ts';
import { DialogFrame, type DialogFrameProps } from './dialog-frame.tsx';
import type { SearchInputProps } from './input.tsx';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import type { BackClosing, Closing, FinalFocus, InitialFocus, Part } from './popup.ts';
import { ScrollBody } from './scroll-body.tsx';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useWindow, Window } from './window.tsx';
import { withRef } from './with-ref.ts';

interface DialogSize {
  /**
   * The width. `small` is for a question or a few fields, `medium` for more of them, and `large` for a page of its own.
   * `full` takes almost the complete window, for a drawing. `content` is as wide as the content, for a picture with a size
   * of its own.
   */
  size?: 'small' | 'medium' | 'large' | 'full' | 'content';
  header?: never;
  search?: never;
}

interface PlainDialogBase<Label extends string>
  extends Omit<NativeProps<'div'>, 'title' | 'aria-label' | 'children'>, BackClosing {
  /** The content brings its own head and its own padding, and each part of it scrolls alone. */
  header: false;
  /** The name of the window, for a screen reader. */
  'aria-label': Name<Label>;
  /** The height is fixed. On a phone, the dialog always takes the complete window. */
  size?: 'large' | 'full';
  /**
   * The content. It gets the button that closes the dialog, and must have a place for it. If it is not there, the dialog
   * shows this button over the content.
   */
  children: (close: ReactElement) => ReactNode;
  search?: never;
  title?: never;
  description?: never;
  before?: never;
  aside?: never;
  hints?: never;
  actions?: never;
}

interface SearchedDialogBase<Label extends string>
  extends Omit<NativeProps<'div'>, 'title' | 'aria-label'>, BackClosing {
  /**
   * A `SearchInput` for the content below it. It is the first line of the dialog, from edge to edge, and gets the focus.
   * On a touch screen, the button that closes the dialog is beside it.
   */
  search: ReactElement<SearchInputProps>;
  /** The name of the window, for a screen reader. */
  'aria-label': Name<Label>;
  /** The height is fixed. On a phone, the dialog always takes the complete window. */
  size?: 'large' | 'full';
  header?: never;
  title?: never;
  description?: never;
  before?: never;
  aside?: never;
  hints?: never;
  actions?: never;
}

type SearchedDialogProps<Label extends string> = SearchedDialogBase<Label> &
  OpenableWindow<ReactElement> &
  Closing &
  InitialFocus &
  FinalFocus;

type PlainDialogProps<Label extends string> = PlainDialogBase<Label> &
  OpenableWindow<ReactElement> &
  Closing &
  InitialFocus &
  FinalFocus;

export type DialogProps<Heading extends ReactNode = ReactNode, Label extends string = string> =
  | (DialogFrameProps<Heading, Label> & DialogSize)
  | PlainDialogProps<Label>
  | SearchedDialogProps<Label>;

/** A window above the page for one short task. The rest of the page waits. On a phone, it is at the bottom. */
export const Dialog = withRef(function Dialog<Heading extends ReactNode, Label extends string>(
  props: DialogProps<Heading, Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  if (props.header === false) {
    const { header: _, search: _search, ...plain } = props;
    return <PlainDialog {...plain} ref={ref} />;
  }
  if (props.search) {
    const { header: _, search, children, size = 'large', ...plain } = props;
    return (
      <PlainDialog {...plain} size={size} ref={ref}>
        {(close) => (
          <>
            <div className="nd-dialog-search nd">
              {search}
              {close}
            </div>
            <ScrollBody className="nd-dialog-found nd">{children}</ScrollBody>
          </>
        )}
      </PlainDialog>
    );
  }
  const { size = 'small', header: _, search: _search, className, ...rest } = props;
  return (
    <DialogFrame {...rest} kind="dialog" ref={ref} className={cx('nd-dialog', className)} data-size={size} />
  );
});

/** Counts the buttons in the content that close the dialog. */
const ClosersContext = createContext<Dispatch<SetStateAction<number>> | null>(null);

function useCloser(): void {
  const count = useContext(ClosersContext);
  useLayoutEffect(() => {
    if (!count) return undefined;
    count((all) => all + 1);
    return () => count((all) => all - 1);
  }, [count]);
}

interface PlainProps
  extends
    Omit<PlainDialogBase<string>, 'header' | 'children' | 'aria-label'>,
    Omit<Part, 'closeOnBack'>,
    InitialFocus,
    FinalFocus {
  trigger?: ReactElement | undefined;
  'aria-label': string;
  children: ReactNode | ((close: ReactElement) => ReactNode);
}

const PlainDialog = withRef(function PlainDialog(
  { size, open, defaultOpen, onOpenChange, onClosed, closeOnBack, className, children, ...rest }: PlainProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const state = useWindow({ open, defaultOpen, onOpenChange, onClosed, closeOnBack });
  const [closers, setClosers] = useState(0);
  return (
    <Window
      {...rest}
      ref={ref}
      kind="dialog"
      state={state}
      className={cx('nd-sheet nd-dialog nd-modal-bare nd-dialog-plain', className)}
      data-size={oneOf(size, ['large', 'full'], 'full')}
    >
      <ClosersContext.Provider value={setClosers}>
        {typeof children === 'function' ? children(<OwnClose />) : children}
      </ClosersContext.Provider>
      {closers === 0 ? <OwnClose className="nd-modal-close nd" /> : null}
    </Window>
  );
});

function OwnClose({ className }: { className?: string }): ReactElement {
  useCloser();
  return <BaseDialog.Close render={<CloseButton className={className} />} />;
}

/** A button that closes the `Dialog`, the `Drawer` or the `Reader` around it. */
export const DialogClose = withRef(function DialogClose(
  props: ButtonProps,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  useCloser();
  return <BaseDialog.Close render={<Button {...props} ref={ref} />} />;
});
