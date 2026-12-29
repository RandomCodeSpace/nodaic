'use client';

import { cx, withRef } from '@nodaic/ui/internal';
import { Spinner } from '@nodaic/ui';
import { useState, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { StepContext } from './step-context.ts';
import { contentOf, given, type Fold, type NoFold, type StepContent } from './step-content.ts';
import { useChatWords } from './words.tsx';
import type { NativeProps } from '@nodaic/ui';

export type TurnState = 'running' | 'done' | 'stopped' | 'failed';

const states: Record<TurnState, true> = { running: true, done: true, stopped: true, failed: true };

/** What the turn changed. */
export interface TurnChanges {
  files: number;
  /** Lines that are new. */
  added?: number;
  /** Lines that are away. */
  removed?: number;
}

interface TurnLineBase extends Omit<NativeProps<'div'>, 'children'> {
  state?: TurnState;
  /** What runs now, for example "Runs the tests". It shows only while the turn runs. */
  doing?: ReactNode;
  /** How long it takes or took: a `Duration` with `since` while it runs, and then with `value`. */
  time?: ReactNode;
  /** Shows after the time, for example "2 files +52 −3". */
  changes?: TurnChanges;
  /** More facts at the end. They are cut first if there is no room. */
  children?: ReactNode;
  /** Buttons after the line. They are beside its button, and not in it. */
  actions?: ReactNode;
}

type Detail =
  | ({
      /** What shows below the line when it opens, for example a `StepList`. It has no elements before that. */
      detail: StepContent;
    } & Fold)
  | {
      detail?: undefined;
      /** Without `detail`, the application shows the details at a different place, for example in a drawer. */
      open: boolean;
      defaultOpen?: never;
      onOpenChange: (open: boolean) => void;
    }
  | ({ detail?: undefined } & NoFold);

export type TurnLineProps = TurnLineBase & Detail;

/**
 * One line for a complete turn of the assistant: what runs and for how long, and later the time and the changes. A press
 * opens the details. The line never goes to a second line, and it keeps its height when the turn ends.
 */
export const TurnLine = withRef(function TurnLine(
  {
    state: givenState = 'done',
    doing,
    time,
    changes,
    children,
    actions,
    detail,
    open,
    defaultOpen = false,
    onOpenChange,
    className,
    ...rest
  }: TurnLineProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useChatWords();
  const [own, setOwn] = useState(defaultOpen);
  // A state that does not exist, from JavaScript, is a turn that is done.
  const state = Object.hasOwn(states, givenState) ? givenState : 'done';
  const folds = detail !== undefined || open !== undefined;
  const shown = folds && (open ?? own);
  const running = state === 'running';

  const facts: ReactNode[] = [];
  const add = (fact: ReactNode): void => {
    if (!given(fact)) return;
    if (facts.length > 0) facts.push(' · ');
    facts.push(fact);
  };
  if (state === 'failed')
    add(
      <span key="state" className="nd-turn-failed">
        {words.failed}
      </span>,
    );
  else if (state === 'stopped') add(words.stopped);
  if (running) add(given(doing) ? doing : words.running);
  else add(time);
  if (changes) add(<Changes key="changes" {...changes} />);
  add(children);

  const line = (
    <>
      {running ? <Spinner kind="dots" tone="info" /> : null}
      <span className="nd-turn-text">{facts}</span>
      {running && given(time) ? (
        // A screen reader can say each change of a name, so a time that counts is not in it.
        <span className="nd-turn-time" aria-hidden="true">
          {time}
        </span>
      ) : null}
    </>
  );
  return (
    <div {...rest} ref={ref} className={cx('nd-turn nd-chat', className)} data-state={state}>
      <div className="nd-turn-row">
        {folds ? (
          <button
            type="button"
            className="nd-turn-line"
            aria-expanded={shown}
            onClick={() => {
              setOwn(!shown);
              onOpenChange?.(!shown);
            }}
          >
            {line}
          </button>
        ) : (
          <span className="nd-turn-line">{line}</span>
        )}
        {given(actions) ? <span className="nd-turn-actions">{actions}</span> : null}
      </div>
      {shown && detail !== undefined ? (
        <StepContext.Provider value={null}>
          <div className="nd-turn-detail nd-flow">{contentOf(detail)}</div>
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
      {added > 0 ? <span className="nd-turn-added"> +{added}</span> : null}
      {removed > 0 ? <span className="nd-turn-removed"> −{removed}</span> : null}
    </>
  );
}
