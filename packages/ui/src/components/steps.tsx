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
  /** What a row shows if there is not enough room: a column, or a line such as "2 of 4: Folder". */
  narrow?: 'column' | 'line';
}

const stateWord = {
  done: 'stepDone',
  current: 'stepCurrent',
  open: 'stepOpen',
  failed: 'stepFailed',
} as const;

export const Steps = withRef(function Steps(
  { options, direction = 'row', narrow = 'column', className, ...rest }: StepsProps,
  ref: ForwardedRef<HTMLOListElement>,
): ReactElement {
  const words = useWords();
  const line = narrow === 'line' && direction === 'row';
  const at = Math.max(
    0,
    options.findIndex(({ state }) => state === 'current' || state === 'failed'),
  );
  return (
    <div className="nd-step-space nd">
      {line ? (
        // A screen reader has the complete list.
        <div className="nd-step-line nd" aria-hidden="true">
          {words.stepLine(at + 1, options.length, options[at]?.label ?? '')}
        </div>
      ) : null}
      <ol
        {...rest}
        ref={ref}
        // oxlint-disable-next-line jsx-a11y/no-redundant-roles -- Safari drops lists without markers
        role="list"
        className={cx('nd-steps', className)}
        data-direction={direction}
        data-narrow={line ? 'line' : undefined}
      >
        {options.map(({ label, state: given }) => {
          const state = given in stateWord ? given : 'open';
          return (
            <li
              key={label}
              className="nd-step nd"
              data-state={state}
              aria-current={state === 'current' ? 'step' : undefined}
            >
              <span className="nd-station nd" />
              <span className="nd-part nd">
                {state === 'done' ? <CheckIcon /> : state === 'failed' ? <CloseIcon /> : null}
                {label}
                <span className="nd-hidden nd">, {words[stateWord[state]]}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
});
