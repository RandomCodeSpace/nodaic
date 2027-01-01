'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Button, type ButtonProps } from './button.tsx';
import type { ChoiceHint } from './choices.tsx';
import { CloseButton, CloseWord } from './close-button.tsx';
import type { Name, OpenableWindow } from './closed-types.ts';
import { cx } from './cx.ts';
import { DialogFrame, Hints, type DialogFrameProps } from './dialog-frame.tsx';
import { firstFocus } from './first-focus.ts';
import type { SearchInputProps } from './input.tsx';
import { joinHandlers } from './join-handlers.ts';
import { canKeep } from './kept.tsx';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import type { BackClosing, Closing, FinalFocus, InitialFocus, Part } from './popup.ts';
import { ScrollBody, type BoxProps } from './scroll-body.tsx';
import { ScrollMore, type MoreBelow } from './scroll-more.tsx';
import type { UnsavedText } from './unsaved.tsx';
import { useJoinedRef } from './use-joined-ref.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useCloseWindow, Window, type Shade } from './window.tsx';
import { withRef } from './with-ref.ts';
import { useWrittenWindow } from './written-window.ts';

interface DialogSize {
  /**
   * The width. `small` is for a question or a few fields, `medium` for more of them, and `large` for a page of its own.
   * `full` takes almost the complete window, for a drawing. `content` is as wide as the content, for a picture with a size
   * of its own.
   */
  size?: 'small' | 'medium' | 'large' | 'full' | 'content';
  /** `strong` is for a picture or a drawing: the page behind it is as dark as behind a `Lightbox`. */
  shade?: Shade;
  header?: never;
  search?: never;
  results?: never;
}

interface PlainDialogBase<Label extends string>
  extends Omit<NativeProps<'div'>, 'title' | 'aria-label' | 'children'>, BackClosing, UnsavedText {
  /**
   * After the first opening, the content stays in the page while the dialog is closed, so that a large one opens at once.
   * Closed, it is hidden and its effects are off. Its state, its words and its places stay, so the dialog does not ask about
   * text that is not saved. It needs React 19.2. With an older one, the content is new at each opening.
   */
  keepMounted?: boolean;
  /** The content brings its own head and its own padding, and each part of it scrolls alone. */
  header: false;
  /** The name of the window, for a screen reader. */
  'aria-label': Name<Label>;
  /** The height is fixed. On a phone, the dialog always takes the complete window. */
  size?: 'large' | 'full';
  /** `strong` is for a picture or a drawing: the page behind it is as dark as behind a `Lightbox`. */
  shade?: Shade;
  /**
   * The content. It gets the button that closes the dialog, and must have a place for it. If it is not there, the dialog
   * shows this button over the content.
   */
  children: (close: ReactElement) => ReactNode;
  search?: never;
  results?: never;
  title?: never;
  description?: never;
  before?: never;
  aside?: never;
  hints?: never;
  actions?: never;
}

/** The attributes and the handlers of the box with the results. This box scrolls. */
export type DialogResults = BoxProps;

interface SearchedDialogBase<Label extends string>
  extends Omit<NativeProps<'div'>, 'title' | 'aria-label'>, BackClosing, UnsavedText {
  /**
   * A `SearchInput` for the content below it. It is the first line of the dialog, from edge to edge, and gets the focus.
   * On a touch screen, the button that closes the dialog is beside it.
   */
  search: ReactElement<SearchInputProps>;
  /** The name of the window, for a screen reader. */
  'aria-label': Name<Label>;
  /**
   * The box around the content, which scrolls: its handlers, for example `onKeyDown` for the keys in the rows, its `ref`
   * and its other attributes.
   */
  results?: DialogResults | undefined;
  /** The keys that work in the window, as a quiet line at the bottom. A touch screen does not show them. */
  hints?: readonly ChoiceHint[];
  /** Says "More below" at the lower edge while something is there, or your words. A press goes on by one view. */
  more?: MoreBelow;
  /** The width. `large` is for rows with much text. The height comes from the content. */
  size?: 'medium' | 'large';
  shade?: never;
  header?: never;
  title?: never;
  description?: never;
  before?: never;
  aside?: never;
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
    const { header: _, search: _search, results: _results, size, className, ...plain } = props;
    return (
      <PlainDialog
        {...plain}
        ref={ref}
        className={className}
        data-size={oneOf(size, ['large', 'full'], 'full')}
      />
    );
  }
  if (props.search) {
    const { header: _, ...searched } = props;
    return <SearchedDialog {...searched} ref={ref} />;
  }
  const { size = 'small', header: _, search: _search, results: _results, className, ...rest } = props;
  return (
    <DialogFrame {...rest} kind="dialog" ref={ref} className={cx('nd-dialog', className)} data-size={size} />
  );
});

const SearchedDialog = withRef(function SearchedDialog(
  { search, results, hints, more, size, className, children, ...rest }: SearchedProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const head = useRef<HTMLDivElement>(null);
  // A filter is before the words, but the user wants to write.
  const field = useMemo(
    () => ({
      get current() {
        return head.current?.querySelector('input') ?? null;
      },
    }),
    [],
  );
  return (
    <PlainDialog
      initialFocus={field}
      {...rest}
      ref={ref}
      className={cx('nd-search-window', className)}
      data-wide={size === 'large' ? '' : undefined}
    >
      {() => (
        <>
          <div ref={head} className="nd-dialog-search nd">
            {search}
            <OwnClose word />
          </div>
          <ScrollBody
            className="nd-dialog-found nd"
            box={results}
            more={more ? <ScrollMore text={more} /> : undefined}
          >
            {children}
          </ScrollBody>
          {hints?.length ? (
            <div className="nd-dialog-foot nd">
              <Hints hints={hints} />
            </div>
          ) : null}
        </>
      )}
    </PlainDialog>
  );
});

/** Counts the buttons in the content that close the dialog. */
const ClosersContext = createContext<((closer: object, there: boolean) => void) | null>(null);

function useCloser(): void {
  const count = useContext(ClosersContext);
  const closer = useRef({});
  useLayoutEffect(() => {
    const { current } = closer;
    count?.(current, true);
    return () => count?.(current, false);
  }, [count]);
}

interface PlainProps
  extends
    Omit<PlainDialogBase<string>, 'header' | 'size' | 'children' | 'aria-label'>,
    Omit<Part, 'closeOnBack'>,
    InitialFocus,
    FinalFocus {
  trigger?: ReactElement | undefined;
  'aria-label': string;
  children: ReactNode | ((close: ReactElement) => ReactNode);
}

interface SearchedProps
  extends
    Omit<PlainProps, 'children' | 'search' | 'results' | 'hints'>,
    Pick<SearchedDialogBase<string>, 'search' | 'results' | 'hints' | 'more' | 'size'> {
  children?: ReactNode;
}

const PlainDialog = withRef(function PlainDialog(
  {
    open,
    defaultOpen,
    onOpenChange,
    onClosed,
    closeOnBack,
    unsaved,
    keepMounted = false,
    className,
    children,
    ...rest
  }: PlainProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const popup = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(popup, ref);
  const { state, handlers, line } = useWrittenWindow(
    popup,
    { open, defaultOpen, onOpenChange, onClosed, closeOnBack },
    // Nothing is lost.
    unsaved ?? (keepMounted && canKeep ? false : undefined),
  );
  const { shown } = state;
  const closers = useRef(new Set<object>());
  const [bare, setBare] = useState(false);
  const count = useCallback((closer: object, there: boolean) => {
    closers.current[there ? 'add' : 'delete'](closer);
    setBare(closers.current.size === 0);
  }, []);
  // The buttons in the content said it already.
  useLayoutEffect(() => {
    setBare(shown && closers.current.size === 0);
  }, [shown]);
  return (
    <Window
      {...joinHandlers(rest, handlers)}
      ref={joined}
      kind="dialog"
      first={firstFocus}
      state={state}
      keepMounted={keepMounted}
      className={cx('nd-sheet nd-dialog nd-modal-bare nd-dialog-plain', className)}
    >
      <ClosersContext.Provider value={count}>
        {typeof children === 'function' ? shown && children(ownClose) : children}
      </ClosersContext.Provider>
      {line}
      {bare ? <OwnClose className="nd-modal-close nd" /> : null}
    </Window>
  );
});

function OwnClose({ word = false, className }: { word?: boolean; className?: string }): ReactElement {
  useCloser();
  const close = useCloseWindow(true);
  return word ? <CloseWord onClick={close} /> : <CloseButton className={className} onClick={close} />;
}

/** Always the same element, so that React draws it one time. */
const ownClose = <OwnClose />;

/** A button that closes the `Dialog`, the `Drawer` or the `Reader` around it, also with text that is not saved. */
export const DialogClose = withRef(function DialogClose(
  { onClick, ...rest }: ButtonProps,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  useCloser();
  const close = useCloseWindow(false);
  return (
    <Button
      {...rest}
      ref={ref}
      onClick={(event) => {
        onClick?.(event);
        close();
      }}
    />
  );
});
