import { ChevronDownIcon } from '@nodaic/ui';
import type { ComponentProps, ForwardedRef, ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';
import { withRef } from './with-ref.ts';

export type ThoughtState = 'waiting' | 'running' | 'done' | 'failed';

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

export interface ThoughtsProps extends Omit<ComponentProps<'ol'>, 'children'> {
  /** What the steps are, for a screen reader. */
  label?: string;
  steps: readonly Thought[];
  /** The text of each state. */
  stateLabels?: Partial<Record<ThoughtState, string>>;
}

const labels: Record<ThoughtState, string> = {
  waiting: 'Waiting',
  running: 'Running',
  done: 'Done',
  failed: 'Failed',
};

/**
 * The steps of an agent as stops on a path. Each look draws the path: a thin line with nodes in
 * Paper, a metro line with stations in Transit.
 */
export const Thoughts = withRef(function Thoughts(
  { label = 'Steps', steps, stateLabels, className, ...rest }: ThoughtsProps,
  ref: ForwardedRef<HTMLOListElement>,
): ReactElement {
  return (
    <ol {...rest} ref={ref} aria-label={label} className={cx('nd-thoughts', className)}>
      {steps.map((step) => {
        const state = stateLabels?.[step.state] ?? labels[step.state];
        // The text of a state that needs attention is visible. The color is never the only sign.
        const loud = step.state === 'running' || step.state === 'failed';
        const line = (
          <>
            <span className="nd-thought-title">{step.title}</span>
            {step.detail ? <ChevronDownIcon /> : null}
            <span className={loud ? 'nd-thought-state' : 'nd-hidden'}>{state}</span>
            {step.time ? <span className="nd-thought-time">{step.time}</span> : null}
          </>
        );
        return (
          <li
            key={step.id}
            className="nd-thought"
            data-state={step.state}
            aria-current={step.state === 'running' ? 'step' : undefined}
          >
            <span className="nd-thought-stop" aria-hidden="true" />
            {step.detail ? (
              <details open={step.open}>
                <summary className="nd-thought-line">{line}</summary>
                <div className="nd-thought-detail">{step.detail}</div>
              </details>
            ) : (
              <div className="nd-thought-line">{line}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
});
