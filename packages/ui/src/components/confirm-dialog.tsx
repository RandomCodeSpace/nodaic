'use client';

import { AlertDialog } from '@base-ui/react/alert-dialog';
import {
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
  type RefObject,
  type ForwardedRef,
  useEffect,
} from 'react';
import type { Name, OpenableWindow, Title } from './closed-types.ts';
import { Button } from './button.tsx';
import { cx } from './cx.ts';
import { useDirectionOf } from './direction.ts';
import { oneOf } from './one-of.ts';
import {
  ask,
  focusOf,
  rootOf,
  type Closing,
  type FinalFocus,
  type InitialFocus,
  type OpenReason,
} from './popup.ts';
import { usePortalContainer } from './theme.tsx';
import { useWords } from './words.tsx';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface ConfirmDialogBase<Heading extends ReactNode, Confirm extends string> extends Omit<
  NativeProps<'div'>,
  'title' | 'children'
> {
  /** The question, for example "Delete this file?". */
  title: Title<Heading>;
  /** What happens after the action. */
  description?: ReactNode;
  /** The text of the action. Use the verb of the question, for example "Delete". */
  confirmLabel: Name<Confirm>;
  /** `danger` is for an action that causes a loss. */
  variant?: 'primary' | 'danger';
  /**
   * The action. If it returns a promise, the dialog waits for it and then closes. If the promise
   * fails, the dialog stays open and shows `errorText`. Record the error in this function.
   */
  onConfirm: () => unknown;
  errorText?: string;
}

export type ConfirmDialogProps<
  Heading extends ReactNode = ReactNode,
  Confirm extends string = string,
> = ConfirmDialogBase<Heading, Confirm> & OpenableWindow<ReactElement> & Closing & InitialFocus & FinalFocus;

/** Asks before an action. A press outside does not close it. */
export const ConfirmDialog = withRef(function ConfirmDialog<
  Heading extends ReactNode,
  Confirm extends string,
>(
  {
    trigger,
    title,
    description,
    confirmLabel,
    variant = 'primary',
    onConfirm,
    errorText,
    open,
    defaultOpen = false,
    onOpenChange,
    onClosed,
    initialFocus,
    finalFocus,
    className,
    ...rest
  }: ConfirmDialogProps<Heading, Confirm>,
  ref: ForwardedRef<HTMLDivElement>,
) {
  const [own, setOwn] = useState(defaultOpen);
  const [direction, read] = useDirectionOf();
  const busyRef = useRef(false);
  const words = useWords();
  const shown = open ?? own;
  // Each opening has its own number, because the parts of the last one stay until they are out of view.
  const [opening, setOpening] = useState({ shown, count: 0 });
  if (opening.shown !== shown) setOpening({ shown, count: opening.count + (shown ? 1 : 0) });
  const change = (next: boolean, reason: OpenReason): boolean => {
    const agreed = ask(onOpenChange, next, reason);
    if (agreed) setOwn(next);
    return agreed;
  };
  return (
    <AlertDialog.Root
      {...rootOf(
        {
          open: shown,
          onOpenChange: (next, { reason, cancel }) => {
            // Escape must not leave an action that runs.
            if (busyRef.current || !change(next, reason)) cancel();
          },
          onClosed,
        },
        read,
      )}
    >
      {trigger ? <AlertDialog.Trigger ref={read} render={trigger} /> : null}
      <AlertDialog.Portal container={usePortalContainer()}>
        <AlertDialog.Backdrop className="nd-backdrop nd" />
        <AlertDialog.Popup
          dir={direction}
          {...rest}
          ref={ref}
          initialFocus={focusOf(initialFocus)}
          finalFocus={focusOf(finalFocus)}
          className={cx('nd-modal nd-dialog', className)}
          data-size="small"
        >
          <AlertDialog.Title className="nd-modal-title nd">{title}</AlertDialog.Title>
          {description ? (
            <AlertDialog.Description className="nd-modal-description nd">
              {description}
            </AlertDialog.Description>
          ) : null}
          <Answer
            key={opening.count}
            open={shown}
            busyRef={busyRef}
            confirmLabel={confirmLabel}
            cancelLabel={words.cancel}
            variant={oneOf(variant, ['primary', 'danger'], 'primary')}
            errorText={errorText ?? words.notDone}
            onConfirm={onConfirm}
            done={() => void change(false, 'done')}
          />
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
});

interface AnswerProps extends Required<
  Pick<ConfirmDialogProps, 'confirmLabel' | 'variant' | 'errorText' | 'onConfirm'>
> {
  cancelLabel: string;
  open: boolean;
  busyRef: RefObject<boolean>;
  done: () => void;
}

/** The buttons. Their state is here, so each opening starts with a new one. */
function Answer({
  open,
  busyRef,
  done,
  confirmLabel,
  cancelLabel,
  variant,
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
    if (end === 'done') done();
  };
  return (
    <div className="nd-modal-answer nd">
      {state === 'failed' ? (
        <p role="alert" className="nd-modal-error nd">
          {errorText}
        </p>
      ) : null}
      <div className="nd-modal-actions nd">
        <AlertDialog.Close render={<Button disabled={busy}>{cancelLabel}</Button>} />
        <Button variant={variant} busy={busy} onClick={() => void confirm()}>
          {confirmLabel}
        </Button>
      </div>
    </div>
  );
}
