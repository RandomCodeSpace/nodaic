'use client';

import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import { CheckIcon, CloseIcon } from './icons.tsx';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';
import type { NativeProps } from './native-props.ts';

export interface Step {
  label: string;
  state: 'done' | 'current' | 'open' | 'failed';
}
export interface StepsProps extends Omit<NativeProps<'ol'>, 'children'> {
  /** The steps in their order. */
  options: readonly Step[];
  direction?: 'row' | 'column';
}

const stateWord = {
  done: 'stepDone',
  current: 'stepCurrent',
  open: 'stepOpen',
  failed: 'stepFailed',
} as const;

export const Steps = withRef(function Steps(
  { options, direction = 'row', className, ...rest }: StepsProps,
  ref: ForwardedRef<HTMLOListElement>,
): ReactElement {
  const words = useWords();
  return (
    <div className="nd-step-space">
      {/* oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari drops lists without markers */}
      <ol {...rest} ref={ref} role="list" className={cx('nd-steps', className)} data-direction={direction}>
        {options.map(({ label, state: given }) => {
          const state = given in stateWord ? given : 'open';
          return (
            <li
              key={label}
              className="nd-step"
              data-state={state}
              aria-current={state === 'current' ? 'step' : undefined}
            >
              <span className="nd-station" />
              <span className="nd-part">
                {state === 'done' ? <CheckIcon /> : state === 'failed' ? <CloseIcon /> : null}
                {label}
                <span className="nd-hidden">, {words[stateWord[state]]}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
});
