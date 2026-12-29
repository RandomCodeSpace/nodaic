'use client';

import { AlertDialog } from '@base-ui/react/alert-dialog';
import {
  useCallback,
  useRef,
  useState,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
  type RefObject,
  type ForwardedRef,
  useEffect,
} from 'react';
import { Button } from './button.tsx';
import { cx } from './cx.ts';
import { useDirectionOf } from './direction.ts';
import { usePortalContainer } from './theme.tsx';
import { useWords } from './words.tsx';
import { withRef } from './with-ref.ts';

export interface ConfirmDialogProps extends Omit<ComponentProps<'div'>, 'title' | 'children'> {
  /** The button that opens it. Without one, use `open`. */
  trigger?: ReactElement;
  /** The question, for example "Delete this file?". */
  title: ReactNode;
  /** What happens after the action. */
  description?: ReactNode;
  /** The text of the action. Use the verb of the question, for example "Delete". */
  confirmLabel: string;
  cancelLabel?: string;
  /** `danger` is for an action that causes a loss. */
  variant?: 'primary' | 'danger';
  /**
   * The action. If it returns a promise, the dialog waits for it and then closes. If the promise
   * fails, the dialog stays open and shows `errorText`. Record the error in this function.
   */
  onConfirm: () => unknown;
  errorText?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/** Asks before an action. A press outside does not close it. */
export const ConfirmDialog = withRef(function ConfirmDialog(
  {
    trigger,
    title,
    description,
    confirmLabel,
    cancelLabel,
    variant = 'primary',
    onConfirm,
    errorText,
    open,
    defaultOpen = false,
    onOpenChange,
    className,
    ...rest
  }: ConfirmDialogProps,
  ref: ForwardedRef<HTMLDivElement>,
) {
  const [own, setOwn] = useState(defaultOpen);
  const [direction, read] = useDirectionOf();
  const busyRef = useRef(false);
  const words = useWords();
  const change = useCallback(
    (next: boolean): void => {
      setOwn(next);
      onOpenChange?.(next);
    },
    [onOpenChange],
  );
  return (
    <AlertDialog.Root
      open={open ?? own}
      onOpenChange={(next, details) => {
        // Escape must not leave an action that runs.
        if (busyRef.current) {
          details.cancel();
          return;
        }
        read(details.trigger);
        change(next);
      }}
    >
      {trigger ? <AlertDialog.Trigger ref={read} render={trigger} /> : null}
      <AlertDialog.Portal container={usePortalContainer()}>
        <AlertDialog.Backdrop className="nd-backdrop" />
        <AlertDialog.Popup
          dir={direction}
          {...rest}
          ref={ref}
          className={cx('nd-modal nd-dialog', className)}
          data-size="small"
        >
          <AlertDialog.Title className="nd-modal-title">{title}</AlertDialog.Title>
          {description ? (
            <AlertDialog.Description className="nd-modal-description">{description}</AlertDialog.Description>
          ) : null}
          <Answer
            busyRef={busyRef}
            confirmLabel={confirmLabel}
            cancelLabel={cancelLabel ?? words.cancel}
            variant={variant}
            errorText={errorText ?? words.notDone}
            onConfirm={onConfirm}
            done={() => change(false)}
          />
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
});

interface AnswerProps extends Required<
  Pick<ConfirmDialogProps, 'confirmLabel' | 'cancelLabel' | 'variant' | 'errorText' | 'onConfirm'>
> {
  busyRef: RefObject<boolean>;
  done: () => void;
}

/** The buttons. Their state is here, so each opening starts with a new one. */
function Answer({
  busyRef,
  done,
  confirmLabel,
  cancelLabel,
  variant,
  errorText,
  onConfirm,
}: AnswerProps): ReactElement {
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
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
    try {
      await onConfirm();
    } catch {
      busyRef.current = false;
      if (shown.current) setState('failed');
      return;
    }
    busyRef.current = false;
    // The application can close the dialog before the action ends.
    if (shown.current) done();
  };
  return (
    <div className="nd-modal-answer">
      {state === 'failed' ? (
        <p role="alert" className="nd-modal-error">
          {errorText}
        </p>
      ) : null}
      <div className="nd-modal-actions">
        <AlertDialog.Close render={<Button disabled={state === 'busy'}>{cancelLabel}</Button>} />
        <Button variant={variant} busy={state === 'busy'} onClick={() => void confirm()}>
          {confirmLabel}
        </Button>
      </div>
    </div>
  );
}
