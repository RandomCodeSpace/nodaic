'use client';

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
import { focusOf, type Closing, type FinalFocus, type FocusTarget, type InitialFocus } from './popup.ts';
import { useOpenControl } from './open-control.ts';
import { ScrollBody } from './scroll-body.tsx';
import { standBeside } from './window-place.ts';
import { WindowText, WindowTitle } from './window-head.tsx';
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
    // In the middle, a press outside does nothing. Beside its control, the question has no dim, and the press cancels it.
    (reason) => reason === 'outside' && !(small && rest.anchor),
  );
  const { shown, change } = state;
  // On a phone, the question stands at the bottom, and the control would look forgotten under the shade.
  useOpenControl(shown && small, rest.anchor);
  return (
    <Window
      {...rest}
      ref={ref}
      kind="confirm"
      stand={stand}
      state={state}
      role="alertdialog"
      titled
      described={Boolean(description)}
      initialFocus={
        safe ? action : ((initialFocus === 'confirm' ? undefined : focusOf(initialFocus)) ?? cancel)
      }
      className={cx('nd-sheet nd-dialog nd-confirm', className)}
    >
      <WindowTitle of={state.id} className="nd-modal-title nd">
        {title}
      </WindowTitle>
      {description ? (
        <WindowText of={state.id} className="nd-modal-description nd">
          {description}
        </WindowText>
      ) : null}
      {children ? <ScrollBody className="nd-modal-body nd">{children}</ScrollBody> : null}
      <Answer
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

interface AnswerProps extends Required<
  Pick<
    ConfirmDialogProps,
    'confirmLabel' | 'cancelLabel' | 'variant' | 'disabled' | 'errorText' | 'onConfirm'
  >
> {
  extraAction: ExtraAction | undefined;
  size: 'small' | 'medium';
  busyRef: RefObject<boolean>;
  cancelRef: RefObject<HTMLButtonElement | null>;
  actionRef: RefObject<HTMLButtonElement | null>;
  close: (reason: 'done' | 'extra-action' | 'close-button') => boolean;
}

/** The buttons. Their state is here, so each opening starts with a new one. */
function Answer({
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
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const busy = state === 'busy';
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
    let end: 'idle' | 'failed' = 'idle';
    try {
      await onConfirm();
    } catch {
      end = 'failed';
    }
    // The application can close the dialog before the action ends. Then another action can run now.
    if (!shown.current) return;
    busyRef.current = false;
    setState(end);
    if (end === 'idle') close('done');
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
        <Button ref={cancelRef} size={size} disabled={busy} onClick={() => close('close-button')}>
          {cancelLabel}
        </Button>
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
