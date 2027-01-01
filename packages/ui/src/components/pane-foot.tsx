'use client';

/* oxlint-disable jsx-a11y/prefer-tag-over-role -- a `dialog` of the browser is above the messages, and they would wait */

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { Button } from './button.tsx';
import type { Name, OpenablePopup, Title } from './closed-types.ts';
import { cx } from './cx.ts';
import { joinHandlers } from './join-handlers.ts';
import { Trigger } from './layer-place.tsx';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import { finalOf, useClosed, usePopup, type Closing, type FinalFocus, type Popup } from './popup.ts';
import { portalAttribute } from './portal-context.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { useLayer } from './use-layer.ts';
import { useScrollMark } from './use-scroll-mark.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface PaneFootProps extends NativeProps<'div'> {
  /** What stands at the start of the line, for example a button. */
  start?: ReactNode;
  /** Quiet words before the buttons, for example "3 files not saved". Without room, their end gives way. */
  note?: ReactNode;
  /**
   * `start` takes all free room, for example a message field in one line. It can grow, and the buttons stay at its last line.
   * In a narrow column, it has a line of its own.
   */
  fills?: boolean;
}

/**
 * The last line of a narrow column, for example of the panel of a `Workspace`. It stays while the content above it scrolls.
 * Its buttons stand at the end. A `PaneQuestion` in it opens above it.
 */
export const PaneFoot = withRef(function PaneFoot(
  { start, note, fills = false, className, children, ...rest }: PaneFootProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  if (fills)
    return (
      <div {...rest} ref={ref} className={cx('nd-pane-foot', className)} data-fills="">
        <div className="nd-pane-start nd">
          <div className="nd-pane-field nd">{start}</div>
          {note ? <span className="nd-pane-note nd">{note}</span> : null}
        </div>
        <div className="nd-pane-end nd">{children}</div>
      </div>
    );
  return (
    <div {...rest} ref={ref} className={cx('nd-pane-foot', className)}>
      {start}
      {start || note ? <span className="nd-pane-note nd">{note}</span> : null}
      {children}
    </div>
  );
});

interface PaneQuestionBase<Heading extends ReactNode, Confirm extends string> extends Omit<
  NativeProps<'div'>,
  'title'
> {
  /** The button that opens it. A second press closes it. */
  trigger: ReactElement;
  /** The question, for example "Publish this version?". */
  title: Title<Heading>;
  /** What happens after the action, in some short lines. */
  children?: ReactNode;
  /** The text of the action. Use the verb of the question, for example "Publish". */
  confirmLabel: Name<Confirm>;
  /** The text of the safe answer. Normally it is "Cancel". */
  cancelLabel?: string;
  /** `danger` is for an action that causes a loss. */
  variant?: 'primary' | 'danger';
  /** The action is off. */
  disabled?: boolean;
  /**
   * The action. If it returns a promise, the question waits for it and then closes. If the promise fails, the question stays
   * open and shows `errorText`. Record the error in this function.
   */
  onConfirm: () => unknown;
  errorText?: string;
}

export type PaneQuestionProps<
  Heading extends ReactNode = ReactNode,
  Confirm extends string = string,
> = PaneQuestionBase<Heading, Confirm> & OpenablePopup & Closing & FinalFocus;

/**
 * A question in a column. It opens above the `PaneFoot` that has its button, as wide as the column and over the content, which
 * stays in use and does not move. Escape and the safe button close it, but not a press beside it.
 */
export const PaneQuestion = withRef(function PaneQuestion<Heading extends ReactNode, Confirm extends string>(
  { trigger, open, defaultOpen, onOpenChange, onClosed, ...rest }: PaneQuestionProps<Heading, Confirm>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const button = useRef<HTMLElement>(null);
  const busy = useRef(false);
  const state = usePopup({
    open,
    defaultOpen,
    // Escape and Back must not leave an action that runs.
    onOpenChange: (next, details) => {
      if (busy.current) details.cancel();
      else onOpenChange?.(next, details);
    },
  });
  const { shown, change } = state;
  useClosed(shown, onClosed);
  return (
    <>
      <Trigger popup={id} shown={shown} onPress={() => change(!shown, 'press')} target={button}>
        {trigger}
      </Trigger>
      {shown ? <Question {...rest} ref={ref} id={id} state={state} button={button} busyRef={busy} /> : null}
    </>
  );
});

type QuestionProps = Omit<PaneQuestionBase<ReactNode, string>, 'trigger'> &
  FinalFocus & {
    id: string;
    state: Popup;
    button: RefObject<HTMLElement | null>;
    busyRef: RefObject<boolean>;
  };

const Question = withRef(function Question(
  {
    id,
    state: { change },
    button,
    busyRef,
    title,
    confirmLabel,
    cancelLabel,
    variant = 'primary',
    disabled = false,
    onConfirm,
    errorText,
    finalFocus,
    className,
    children,
    ...rest
  }: QuestionProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  useScrollMark();
  const words = useWords();
  const popup = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(popup, ref);
  const cancel = useRef<HTMLButtonElement>(null);
  const layer = useLayer({
    popup,
    modal: false,
    // A person can read the content while the question is open.
    leave: (reason) => (reason === 'escape' || reason === 'back') && change(false, reason),
    first: () => cancel.current,
    finalFocus: finalOf(finalFocus),
    control: () => button.current,
  });
  const [step, setStep] = useState<'idle' | 'busy' | 'failed'>('idle');
  const isThere = useRef(false);
  useEffect(() => {
    isThere.current = true;
    return () => {
      isThere.current = false;
      busyRef.current = false;
    };
  }, [busyRef]);
  const confirm = async (): Promise<void> => {
    busyRef.current = true;
    setStep('busy');
    let end: 'idle' | 'failed' = 'idle';
    try {
      await onConfirm();
    } catch {
      end = 'failed';
    }
    // The application can close it before the action ends.
    if (!isThere.current) return;
    busyRef.current = false;
    setStep(end);
    if (end === 'idle') change(false, 'done');
  };
  return (
    // The engine of the popups knows a popup by its place. This one is in the column, and not at the end of the page.
    <div className="nd-pane-question-place nd" {...{ [portalAttribute]: '' }}>
      <div
        {...joinHandlers(rest, layer)}
        ref={joined}
        id={id}
        role="dialog"
        aria-labelledby={`${id}title`}
        tabIndex={-1}
        data-nd-popup="confirm"
        className={cx('nd-pane-question', className)}
      >
        <div className="nd-pane-question-body nd">
          <h2 id={`${id}title`} className="nd-pane-question-title nd">
            {title}
          </h2>
          {children}
        </div>
        {step === 'failed' ? (
          <p role="alert" className="nd-pane-question-error nd">
            {errorText ?? words.notDone}
          </p>
        ) : null}
        <div className="nd-pane-question-answer nd">
          <Button ref={cancel} disabled={step === 'busy'} onClick={() => change(false, 'close-button')}>
            {cancelLabel || words.cancel}
          </Button>
          <Button
            variant={oneOf(variant, ['primary', 'danger'], 'primary')}
            busy={step === 'busy'}
            disabled={disabled}
            onClick={() => void confirm()}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
});
