import type { ReactElement, ReactNode, RefObject } from 'react';
import { useFocusBack } from './composer-live.tsx';

/** A question that waits for the person. */
export interface ComposerAsk {
  /** The question, for example a command, some choices or the fields of a form. It scrolls if it is high. */
  question: ReactNode;
  /** With `false`, there is no field for a text, for example below a form or a password. The draft stays. */
  field?: boolean | undefined;
  /** Some quiet words before the buttons, for example "2 of 12 chosen", or what `wider` permits. */
  note?: string | undefined;
  /** The button that says no. Each of the three buttons has the same place in all questions. */
  no?: ReactNode;
  /** The button for a yes that also counts for later. On a phone, it has a line of its own with the `note` in it. */
  wider?: ReactNode;
  /** The button that says yes. With `type="submit"`, it calls `onSend` with the text. */
  yes?: ReactNode;
}

/** A part that goes away with the question. If it has the focus, the text of the field gets it. */
export function AskPart({
  area,
  className,
  children,
}: {
  area: RefObject<HTMLElement | null>;
  className: string;
  children: ReactNode;
}): ReactElement {
  return (
    <div ref={useFocusBack<HTMLDivElement>(area)} className={className}>
      {children}
    </div>
  );
}

/** The buttons of a question, at the end of the last line. */
export function Answers({
  id,
  ask: { note, no, wider, yes },
}: {
  id: string;
  ask: ComposerAsk;
}): ReactElement {
  return (
    <div className="nd-composer-answers nd">
      {note ? (
        <span id={id} className="nd-composer-note nd">
          {note}
        </span>
      ) : null}
      {no ? <span className="nd-composer-no nd">{no}</span> : null}
      {wider ? (
        // The words say what this button permits.
        <span className="nd-composer-wider nd" {...(note && { role: 'group', 'aria-labelledby': id })}>
          {wider}
        </span>
      ) : null}
      {yes ? <span className="nd-composer-yes nd">{yes}</span> : null}
    </div>
  );
}
