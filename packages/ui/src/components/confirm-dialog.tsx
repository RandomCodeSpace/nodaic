'use client';

import { Dialog } from '@base-ui/react/dialog';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import type { PopupAnchor } from './anchor.ts';
import { Button } from './button.tsx';
import type { Anchored, Name, OpenableWindow, Title } from './closed-types.ts';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import {
  focusOf,
  type BaseChange,
  type Closing,
  type FinalFocus,
  type FocusTarget,
  type InitialFocus,
} from './popup.ts';
import { useOpenControl } from './open-control.ts';
import { ScrollBody } from './scroll-body.tsx';
import { standBeside } from './window-place.ts';
import { useWindow, Window, type Stand } from './window.tsx';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface ExtraAction {
  label: string;
  icon?: ReactElement;
  onClick: () => void;
}

interface ConfirmDialogBase<Heading extends ReactNode, Confirm extends string> extends Omit<
  NativeProps<'div'>,
  'title'
> {
  /** The question, for example "Delete this file?". */
  title: Title<Heading>;
  /** What happens after the action. */
  description?: ReactNode;
  /** More content below the description, for example a field. */
  children?: ReactNode;
  /** The text of the action. Use the verb of the question, for example "Delete". */
  confirmLabel: Name<Confirm>;
  /** The text of the other answer. Normally it is "Cancel". */
  cancelLabel?: string;
  /** The action is off, for example until the user wrote a name. */
  disabled?: boolean;
  /**
   * The action. If it returns a promise, the dialog waits for it and then closes. If the promise
   * fails, the dialog stays open and shows `errorText`. Record the error in this function.
   */
  onConfirm: () => unknown;
  /** One more answer, as a quiet button at the start of the row. It closes the dialog. */
  extraAction?: ExtraAction | undefined;
  errorText?: string;
}

type Start =
  | {
      variant?: 'primary';
      /**
       * What gets the focus after the opening. Normally it is the button that cancels. With `confirm`, it is the button of
       * the action, so that Enter does it: only for an action that is safe.
       * @shown 'confirm' | RefObject<HTMLElement> | false
       */
      initialFocus?: FocusTarget | 'confirm';
    }
  | ({
      /** `danger` is for an action that causes a loss. */
      variant: 'danger';
    } & InitialFocus);

export type ConfirmDialogProps<
  Heading extends ReactNode = ReactNode,
  Confirm extends string = string,
> = ConfirmDialogBase<Heading, Confirm> &
  Closing &
  Start &
  FinalFocus &
  (Anchored<PopupAnchor> | (OpenableWindow<ReactElement> & { anchor?: never }));

/**
 * Asks before an action. In the middle of the window, a press outside does not close it. With an `anchor`, it is a small
 * panel at the control that asked, if the user can see this control and the window is wide.
 */
export const ConfirmDialog = withRef(function ConfirmDialog<
  Heading extends ReactNode,
  Confirm extends string,
>(
  {
    title,
    description,
    confirmLabel,
    cancelLabel,
    variant = 'primary',
    disabled = false,
    onConfirm,
    extraAction,
    errorText,
    open,
    defaultOpen,
    onOpenChange,
    onClosed,
    initialFocus,
    className,
    children,
    ...rest
  }: ConfirmDialogProps<Heading, Confirm>,
  ref: ForwardedRef<HTMLDivElement>,
) {
  const busyRef = useRef(false);
  const cancel = useRef<HTMLButtonElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const safe = initialFocus === 'confirm' && variant !== 'danger' && !disabled;
  const words = useWords();
  // Only the page knows if the user can see the control.
  const [small, setSmall] = useState(false);
  const stand = useCallback<Stand>((popup, at) => standBeside(popup, at, setSmall), []);
  const state = useWindow(
    {
      open,
      defaultOpen,
      onClosed,
      // Escape and Back must not leave an action that runs.
      onOpenChange: (next, details) => {
        if (busyRef.current) details.cancel();
        else onOpenChange?.(next, details);
      },
    },
    isOnDim,
  );
  const { shown, change } = state;
  // On a phone, the question stands at the bottom, and the control would look forgotten under the shade.
  useOpenControl(shown && small, rest.anchor);
  // Each opening has its own number, because the parts of the last one stay until they are out of view.
  const [opening, setOpening] = useState({ shown, count: 0 });
  if (opening.shown !== shown) setOpening({ shown, count: opening.count + (shown ? 1 : 0) });
  return (
    <Window
      {...rest}
      ref={ref}
      kind="confirm"
      stand={stand}
      state={state}
      role="alertdialog"
      initialFocus={
        safe ? action : ((initialFocus === 'confirm' ? undefined : focusOf(initialFocus)) ?? cancel)
      }
      className={cx('nd-sheet nd-dialog nd-confirm', className)}
    >
      <Dialog.Title className="nd-modal-title nd">{title}</Dialog.Title>
      {description ? (
        <Dialog.Description className="nd-modal-description nd">{description}</Dialog.Description>
      ) : null}
      {children ? <ScrollBody className="nd-modal-body nd">{children}</ScrollBody> : null}
      <Answer
        key={opening.count}
        open={shown}
        size={small ? 'small' : 'medium'}
        busyRef={busyRef}
        cancelRef={cancel}
        actionRef={action}
        confirmLabel={confirmLabel}
        cancelLabel={cancelLabel || words.cancel}
        variant={oneOf(variant, ['primary', 'danger'], 'primary')}
        disabled={disabled}
        extraAction={extraAction}
        errorText={errorText ?? words.notDone}
        onConfirm={onConfirm}
        close={(reason) => change(false, reason)}
      />
    </Window>
  );
});

/** Beside its control, the question has no dim, so a press outside cancels it. In the middle, it does nothing. */
function isOnDim({ reason, event: { target } }: BaseChange): boolean {
  return reason === 'outside-press' && !(target instanceof Element && target.matches('[data-beside]'));
}

interface AnswerProps extends Required<
  Pick<
    ConfirmDialogProps,
    'confirmLabel' | 'cancelLabel' | 'variant' | 'disabled' | 'errorText' | 'onConfirm'
  >
> {
  extraAction: ExtraAction | undefined;
  open: boolean;
  size: 'small' | 'medium';
  busyRef: RefObject<boolean>;
  cancelRef: RefObject<HTMLButtonElement | null>;
  actionRef: RefObject<HTMLButtonElement | null>;
  close: (reason: 'done' | 'extra-action') => boolean;
}

/** The buttons. Their state is here, so each opening starts with a new one. */
function Answer({
  open,
  size,
  busyRef,
  cancelRef,
  actionRef,
  close,
  confirmLabel,
  cancelLabel,
  variant,
  disabled,
  extraAction,
  errorText,
  onConfirm,
}: AnswerProps): ReactElement {
  const [state, setState] = useState<'idle' | 'busy' | 'failed' | 'done'>('idle');
  // After a success, the buttons stay off until the window is out of view. The application can keep it open.
  const busy = state === 'busy' || (state === 'done' && !open);
  const shown = useRef(false);
  useEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
      busyRef.current = false;
    };
  }, [busyRef]);
  const confirm = async (): Promise<void> => {
    busyRef.current = true;
    setState('busy');
    let end: 'done' | 'failed' = 'done';
    try {
      await onConfirm();
    } catch {
      end = 'failed';
    }
    // The application can close the dialog before the action ends. Then another action can run now.
    if (!shown.current) return;
    busyRef.current = false;
    setState(end);
    if (end === 'done') close('done');
  };
  return (
    <div className="nd-modal-answer nd">
      {state === 'failed' ? (
        <p role="alert" className="nd-modal-error nd">
          {errorText}
        </p>
      ) : null}
      <div className="nd-modal-actions nd">
        {extraAction ? (
          <Button
            variant="quiet"
            size={size}
            disabled={busy}
            className="nd-modal-extra nd"
            onClick={() => {
              close('extra-action');
              extraAction.onClick();
            }}
          >
            {extraAction.icon}
            {extraAction.label}
          </Button>
        ) : null}
        <Dialog.Close
          render={
            <Button ref={cancelRef} size={size} disabled={busy}>
              {cancelLabel}
            </Button>
          }
        />
        <Button
          ref={actionRef}
          size={size}
          variant={variant}
          busy={busy}
          disabled={disabled}
          onClick={() => void confirm()}
        >
          {confirmLabel}
        </Button>
      </div>
    </div>
  );
}
