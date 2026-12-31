import { useEffect, useRef, type ReactElement, type ReactNode, type RefObject } from 'react';
import { announce } from './announce.ts';
import { Button } from './button.tsx';
import { Dot } from './dot.tsx';
import { CheckIcon, CircleCrossIcon, LockIcon } from './icons.tsx';
import { tabStops } from './tab-stops.ts';
import { useWords } from './words.tsx';

/** What happened to a change that a person made in a `Setting` or in a `Field`. */
export type Answer =
  | { kind: 'saving'; text?: string | undefined }
  | {
      kind: 'saved';
      text?: string | undefined;
      /** Shows "Undo". The press gives the focus back to the control. */
      onUndo?: (() => void) | undefined;
    }
  | {
      kind: 'refused';
      /** Why, and what counts now, for example "Not saved. The server did not answer, so it is still off." */
      text: string;
      /** Shows "Try again". */
      onRetry?: (() => void) | undefined;
    }
  | {
      /** A rule turned it off, so a person cannot change it. */
      kind: 'locked';
      text: string;
    };

interface AnswerLineProps {
  answer: Answer;
  id: string;
  /** The element with the name of the control. */
  labelId: string;
  /** The place of the control. It gets the focus back, because the button goes away. */
  control: RefObject<HTMLElement | null>;
}

const marks: Record<Answer['kind'], ReactNode> = {
  saving: <Dot tone="work" />,
  saved: <CheckIcon />,
  refused: <CircleCrossIcon />,
  locked: <LockIcon />,
};

/** One line of 24 px. Its place is always there, so nothing moves when it comes. */
export function AnswerLine({ answer, id, labelId, control }: AnswerLineProps): ReactElement {
  const words = useWords();
  const { kind } = answer;
  const act = kind === 'saved' ? answer.onUndo : kind === 'refused' ? answer.onRetry : undefined;
  return (
    <span
      id={id}
      className="nd-reply nd"
      data-kind={kind}
      // "Saving" has the room for these words, so that nothing moves in a setting when it is saved.
      data-room={kind === 'saving' || kind === 'saved' ? words.saved + words.undo : undefined}
    >
      {marks[kind]}
      <span className="nd-reply-text nd">{textOf(answer, words)}</span>
      {act ? (
        <Button
          size="tiny"
          {...(kind === 'saved' ? { variant: 'quiet', tone: 'info' } : { variant: 'secondary' })}
          aria-describedby={labelId}
          onClick={() => {
            if (control.current) tabStops(control.current, () => true)[0]?.focus({ preventScroll: true });
            act();
          }}
        >
          {kind === 'saved' ? words.undo : words.tryAgain}
        </Button>
      ) : null}
    </span>
  );
}

const textOf = (answer: Answer, words: { saving: string; saved: string }): string =>
  answer.text ?? (answer.kind === 'saving' ? words.saving : words.saved);

/** A screen reader hears the result one time, with the name of the control. What still runs is no result. */
export function useSaidAnswer(answer: Answer | null | undefined, label: RefObject<HTMLElement | null>): void {
  const words = useWords();
  const text = answer?.kind === 'saved' || answer?.kind === 'refused' ? textOf(answer, words) : undefined;
  // An answer that is there from the start is not news.
  const last = useRef(text);
  useEffect(() => {
    if (last.current === text) return;
    last.current = text;
    if (text !== undefined && label.current) announce(label.current, `${label.current.textContent}: ${text}`);
  }, [text, label]);
}
