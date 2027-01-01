'use client';

import {
  useId,
  useRef,
  useState,
  type ForwardedRef,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';
import { Button } from './button.tsx';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { given } from './given.ts';
import { AlertIcon } from './icons.tsx';
import type { NativeProps } from './native-props.ts';
import { tabStops } from './tab-stops.ts';
import { useFirst } from './use-first.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

/** A question that a row asks in its own place, before it does something that a person cannot take back. */
export interface RowQuestion {
  /** What happens, for example "2 files are not saved. They will be lost:". */
  title: string;
  /** More about it, for example the names of the files. */
  text?: ReactNode;
  /** The buttons that do it. The safe button is not one of them: it stands where the first press was. */
  actions: ReactNode;
  /** The word on the safe button. Without it, the word is "Cancel". */
  cancelLabel?: string | undefined;
  /** The person pressed the safe button or Escape. Take the question away. */
  onCancel: () => void;
}

/** What a person reads on a control. A control that comes again is a new element with the same words. */
const wordsOf = (control: Element | null): string | undefined =>
  control?.matches('button, a') ? (control.getAttribute('aria-label') ?? control.textContent) : undefined;

/**
 * Gives the focus to a button that a row shows in the place of its own ones. When the button goes away, the focus goes back to
 * the control that had it before, or to the first one in this place. `back` is this place, if it is not the element around the button.
 */
export function useFocusInPlace(
  button: RefObject<HTMLElement | null>,
  row: string,
  back?: RefObject<HTMLElement | null>,
): void {
  const isFirst = useFirst();
  // The first drawing of the button is the last time that the control before it is in the page.
  const [asked] = useState(() =>
    typeof document === 'undefined' ? undefined : wordsOf(document.activeElement),
  );
  useLayoutEffect(() => {
    const own = button.current;
    const place = back?.current ?? own?.parentElement;
    const around = own?.closest<HTMLElement>(row);
    if (!own || !place || !around) return undefined;
    // Only the person who pressed something in this row waits for it.
    if (isFirst() && (isFree() || around.contains(document.activeElement)))
      own.focus({ preventScroll: true });
    return () => {
      // The browser takes the focus away together with the button, and the next control of the row is there a moment later.
      const had = isFree(around);
      queueMicrotask(() => {
        if (!had || own.isConnected || !around.isConnected || !isFree(around)) return;
        const controls = place.isConnected ? tabStops(place, () => true) : [];
        const control = (asked && controls.find((each) => wordsOf(each) === asked)) || controls[0];
        if (!control && !around.hasAttribute('tabindex')) around.tabIndex = -1;
        (control ?? around).focus({ preventScroll: true });
      });
    };
  }, [button, row, back, isFirst, asked]);
}

/** Nothing has the focus, or something in `around` that can lose it. */
function isFree(around?: Element): boolean {
  const { activeElement } = document;
  return (
    activeElement === null || activeElement === document.body || around?.contains(activeElement) === true
  );
}

/** Escape is the safe answer. */
export function cancelOnEscape(event: KeyboardEvent, onCancel: () => void): void {
  if (event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing) return;
  event.preventDefault();
  event.stopPropagation();
  onCancel();
}

interface KeepButtonProps {
  question: Pick<RowQuestion, 'title' | 'cancelLabel' | 'onCancel'>;
  /** The row around it, as a selector. */
  row: string;
  size?: 'small' | 'medium';
  back?: RefObject<HTMLElement | null>;
}

/** The safe button. It gets the focus, so a second press in the same place does no harm. */
export function KeepButton({ question, row, size = 'small', back }: KeepButtonProps): ReactElement {
  const words = useWords();
  const word = question.cancelLabel ?? words.cancel;
  const button = useRef<HTMLButtonElement>(null);
  useFocusInPlace(button, row, back);
  useLayoutEffect(() => {
    const first = back?.current?.querySelector('button');
    // The button that does it stands after this one. It must not come below the pointer that made the first press.
    if (first && button.current)
      button.current.style.minInlineSize = `min(100%, ${String(first.getBoundingClientRect().width)}px)`;
  }, [back]);
  return (
    <Button
      ref={button}
      size={size}
      // A person who hears only this button must know what it keeps.
      aria-label={`${word}: ${question.title}`}
      // The second press of a double click is not an answer. The person did not read the question yet.
      onClick={(event) => {
        if (event.detail < 2) question.onCancel();
      }}
    >
      {word}
    </Button>
  );
}

/** What a row shows below its line while it asks. */
export function QuestionText({ question }: { question: RowQuestion }): ReactElement {
  const id = useId();
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a fieldset is for form controls
    <div role="group" aria-labelledby={id} className="nd-asks nd">
      <strong id={id} className="nd-asks-title nd">
        <AlertIcon />
        {question.title}
      </strong>
      {given(question.text) ? <div className="nd-asks-text nd-flow nd">{question.text}</div> : null}
      <div className="nd-asks-actions nd">{question.actions}</div>
    </div>
  );
}

const questionRow = '[data-nd-question]';

export interface QuestionProps<Heading extends string = string> extends Omit<NativeProps<'div'>, 'title'> {
  /** The question is there, and the children are not. */
  open: boolean;
  /** What happens, in one sentence. */
  title: Name<Heading>;
  /** The buttons that do it. They stand after the safe button. */
  actions: ReactNode;
  /** The word on the safe button. Without it, the word is "Cancel". */
  cancelLabel?: string | undefined;
  /** The person pressed the safe button or Escape. Take the question away. */
  onCancel: () => void;
  /** The words, and below them the button that asks. It must be the first one of its line. */
  children: ReactNode;
}

/**
 * A question in the place of some words and their button. The children keep their place below it, so the safe button stands
 * where the first press was. In a list and in settings, the row has a `question` of its own.
 */
export const Question = withRef(function Question<Heading extends string>(
  { open, title, actions, cancelLabel, onCancel, className, children, ...rest }: QuestionProps<Heading>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const before = useRef<HTMLDivElement>(null);
  return (
    <div {...rest} ref={ref} className={cx('nd-question', className)} data-nd-question="">
      <div ref={before} className="nd-question-rest nd" data-hides={open ? '' : undefined}>
        {children}
      </div>
      {open ? (
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Escape is the safe answer of its buttons
        <div
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a fieldset is for form controls
          role="group"
          aria-labelledby={id}
          className="nd-question-asks nd"
          onKeyDown={(event) => cancelOnEscape(event, onCancel)}
        >
          <p id={id} className="nd-asks-words nd">
            {title}
          </p>
          <div className="nd-asks-actions nd">
            <KeepButton
              question={{ title, cancelLabel, onCancel }}
              row={questionRow}
              size="medium"
              back={before}
            />
            {actions}
          </div>
        </div>
      ) : null}
    </div>
  );
});
