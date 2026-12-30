'use client';

import { cx, toneOrNone, withRef } from '@nodaic/ui/internal';
import { DiffCount, Spinner } from '@nodaic/ui';
import { useId, useState, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { StepContext } from './step-context.ts';
import { contentOf, given, type Fold, type StepContent } from './step-content.ts';
import { useChatWords, type ChatWords } from './words.tsx';
import type { NativeProps, Tone } from '@nodaic/ui';

/** `waiting` is a turn that needs the user, for example for a permission. */
export type TurnState = 'running' | 'waiting' | 'done' | 'stopped' | 'failed';

/** The word of a state, and its tone. */
const states = {
  running: ['running', undefined],
  waiting: ['waitingForYou', 'attention'],
  done: ['done', undefined],
  stopped: ['stopped', undefined],
  failed: ['failed', 'danger'],
} as const satisfies Record<TurnState, readonly [keyof ChatWords, Tone | undefined]>;

/** What the turn changed. */
export interface TurnChanges {
  files: number;
  /** Lines that are new. */
  added?: number;
  /** Lines that are away. */
  removed?: number;
  /**
   * Shows the changes. With it, the number of files and the counts are a button of their own at the end of the line, so one
   * press opens them.
   */
  onOpen?: () => void;
  /** What `onOpen` opens. With `dialog`, a screen reader says that a window comes. Without it, it is a page or a panel. */
  opens?: 'dialog';
}

interface TurnLineBase extends Omit<NativeProps<'div'>, 'children'> {
  state?: TurnState;
  /** The word for the state, if it is not the normal one, for example "Interrupted". */
  stateLabel?: string;
  /** The meaning of this word. */
  tone?: Tone;
  /** What runs now, for example "Runs the tests". It shows only while the turn runs. */
  doing?: ReactNode;
  /** How long it takes or took: a `Duration` with `since` while it runs, and then with `value`. */
  time?: ReactNode;
  /** Shows after the time, for example "2 files +52 −3". */
  changes?: TurnChanges;
  /** More facts at the end. They are cut first if there is no room. */
  children?: ReactNode;
  /** What a press does, for a screen reader, for example "Show the details". It comes after the facts. */
  pressLabel?: string;
  /** A button after the line that is always there, for example "Undo". It is beside the button of the line. */
  mainAction?: ReactNode;
  /**
   * More buttons. With a pointer, they show when it is on the line, when it rests on the answer or the steps above the line
   * in a `Conversation`, or when one of them has the focus.
   */
  actions?: ReactNode;
}

type Detail =
  | ({
      /**
       * What shows below the line when it opens, for example a `StepList`. It has no elements before that. With
       * `undefined` or `false`, nothing opens.
       */
      detail?: StepContent;
      detailPlace?: 'below';
    } & Fold)
  | {
      detail?: never;
      /** The application shows the details at a different place, for example in a drawer. */
      detailPlace: 'elsewhere';
      open: boolean;
      defaultOpen?: never;
      onOpenChange: (open: boolean) => void;
    };

export type TurnLineProps = TurnLineBase & Detail;

/**
 * One line for a complete turn of the assistant: what runs and for how long, and later the time and the changes. A press
 * opens the details. The line never goes to a second line, and it keeps its height when the turn ends.
 */
export const TurnLine = withRef(function TurnLine(
  {
    state: givenState = 'done',
    stateLabel,
    tone,
    doing,
    time,
    changes,
    children,
    pressLabel,
    mainAction,
    actions,
    detail,
    detailPlace,
    open,
    defaultOpen = false,
    onOpenChange,
    className,
    ...rest
  }: TurnLineProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useChatWords();
  const id = useId();
  const [own, setOwn] = useState(defaultOpen);
  // A state that does not exist, from JavaScript, is a turn that is done.
  const state = Object.hasOwn(states, givenState) ? givenState : 'done';
  const folds = given(detail) || detailPlace === 'elsewhere';
  const shown = folds && (open ?? own);
  const running = state === 'running';

  const facts: ReactNode[] = [];
  const add = (fact: ReactNode): void => {
    if (!given(fact)) return;
    if (facts.length > 0) facts.push(' · ');
    facts.push(fact);
  };
  const [word, ownTone] = states[state];
  if (stateLabel !== undefined || (state !== 'done' && !running))
    add(
      <span key="state" className="nd-turn-state nd" data-tone={toneOrNone(tone) ?? ownTone}>
        {stateLabel ?? words[word]}
      </span>,
    );
  if (running)
    add(
      <span key="doing" className="nd-turn-live nd">
        {given(doing) ? doing : words.running}
      </span>,
    );
  else add(time);
  const press = changes?.onOpen;
  const counts = changes ? <Changes key="changes" {...changes} /> : null;
  if (!press) add(counts);
  add(children);

  const line = (
    <>
      {running ? <Spinner kind="dots" className="nd-turn-live nd" /> : null}
      <span className="nd-turn-text nd">
        {facts}
        {/* A hidden box would add a space before the point. */}
        {folds && pressLabel ? <span className="nd-turn-press nd">. {pressLabel}</span> : null}
      </span>
      {running && given(time) ? (
        // A screen reader can say each change of a name, so a time that counts is not in it.
        <span className="nd-turn-time nd" aria-hidden="true">
          {time}
        </span>
      ) : null}
    </>
  );
  return (
    <div {...rest} ref={ref} className={cx('nd-turn nd-chat', className)} data-state={state}>
      <div className="nd-turn-row nd">
        {running || folds || facts.length > 0 || press ? (
          <div
            className="nd-turn-lead nd"
            data-folds={folds ? '' : undefined}
            data-open={shown ? '' : undefined}
          >
            {folds ? (
              <button
                type="button"
                className="nd-turn-line nd"
                aria-expanded={shown}
                // Closed, the details have no element.
                aria-controls={shown && given(detail) ? id : undefined}
                onClick={() => {
                  setOwn(!shown);
                  onOpenChange?.(!shown);
                }}
              >
                {line}
              </button>
            ) : (
              <span className="nd-turn-line nd">{line}</span>
            )}
            {press ? (
              <>
                <span className="nd-turn-point nd" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  className="nd-turn-changes nd"
                  aria-haspopup={changes?.opens === 'dialog' ? 'dialog' : undefined}
                  onClick={press}
                >
                  {counts}
                </button>
              </>
            ) : null}
          </div>
        ) : null}
        {given(mainAction) ? <span className="nd-turn-main nd">{mainAction}</span> : null}
        {given(actions) ? <span className="nd-turn-actions nd-late nd">{actions}</span> : null}
      </div>
      {shown && given(detail) ? (
        <StepContext.Provider value={null}>
          <div id={id} className="nd-turn-detail nd-flow nd">
            {contentOf(detail)}
          </div>
        </StepContext.Provider>
      ) : null}
    </div>
  );
});

/** The sign says what the color says. */
function Changes({ files, added = 0, removed = 0 }: TurnChanges): ReactElement {
  const words = useChatWords();
  return (
    <>
      {words.files(files)}
      {added > 0 || removed > 0 ? (
        <>
          {' '}
          <DiffCount added={added} removed={removed} className="nd-turn-count nd" />
        </>
      ) : null}
    </>
  );
}
