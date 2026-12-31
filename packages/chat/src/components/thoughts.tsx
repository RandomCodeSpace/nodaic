import { cx, withRef } from '@nodaic/ui/internal';
import { ChevronDownIcon, Spinner } from '@nodaic/ui';
import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import { useChatWords } from './words.tsx';
import type { NativeProps } from '@nodaic/ui';

export type ThoughtState = 'waiting' | 'running' | 'done' | 'failed';

const states: Record<ThoughtState, true> = { waiting: true, running: true, done: true, failed: true };

export interface Thought {
  id: string;
  title: ReactNode;
  state: ThoughtState;
  /** How long the step took, as the application writes it, for example "1.2 s". */
  time?: ReactNode;
  /** More text. With it, the step opens and closes. */
  detail?: ReactNode;
  /** The detail is open at the start. */
  open?: boolean;
}

export interface ThoughtsProps extends Omit<NativeProps<'ol'>, 'children'> {
  /** What the steps are, for a screen reader. */
  label?: string;
  steps: readonly Thought[];
}

/**
 * The steps of an agent as stops on a path. Each look draws the path: a thin line with nodes in
 * Paper, a metro line with stations in Transit.
 */
export const Thoughts = withRef(function Thoughts(
  { label, steps, className, ...rest }: ThoughtsProps,
  ref: ForwardedRef<HTMLOListElement>,
): ReactElement {
  const words = useChatWords();
  return (
    <ol
      {...rest}
      ref={ref}
      aria-label={label ?? words.steps}
      className={cx('nd-thoughts nd-chat', className)}
    >
      {steps.map(({ state: given, ...step }) => {
        // A state that does not exist, from JavaScript, is a step that waits.
        const now = Object.hasOwn(states, given) ? given : 'waiting';
        const state = words[now];
        // The text of a state that needs attention is visible. The color is never the only sign.
        const loud = now === 'running' || now === 'failed';
        const line = (
          <>
            <span className="nd-thought-title nd">{step.title}</span>
            {step.detail ? <ChevronDownIcon /> : null}
            <span className={loud ? 'nd-thought-state nd' : 'nd-hidden nd'}>{state}</span>
            {step.time ? <span className="nd-thought-time nd">{step.time}</span> : null}
          </>
        );
        return (
          <li
            key={step.id}
            className="nd-thought nd"
            data-state={now}
            aria-current={now === 'running' ? 'step' : undefined}
          >
            <span className="nd-thought-stop nd" aria-hidden="true">
              {now === 'running' ? <Spinner tone="info" /> : null}
            </span>
            {step.detail ? (
              <details className="nd-part nd" open={step.open}>
                <summary className="nd-thought-line nd">{line}</summary>
                <div className="nd-thought-detail nd-flow nd">{step.detail}</div>
              </details>
            ) : (
              <div className="nd-thought-line nd">{line}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
});
