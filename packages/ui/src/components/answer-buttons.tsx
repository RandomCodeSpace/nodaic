'use client';

import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';
import { given } from './given.ts';
import { longestOf } from './grid-keys.ts';
import type { NativeProps } from './native-props.ts';
import { Recommended } from './recommended.tsx';
import { Spinner } from './spinner.tsx';
import { withRef } from './with-ref.ts';

export interface AnswerOption<Value extends string = string> {
  value: Value;
  label: ReactNode;
  /** What the answer does, in quiet words after the label. */
  detail?: ReactNode;
  /** For an answer that destroys something: one or two words before the detail. They and the label get the tone of a warning. */
  warning?: ReactNode;
  /** Puts the mark "Recommended" on the upper edge. */
  recommended?: boolean | undefined;
  disabled?: boolean | undefined;
}

interface AnswerButtonsBase<Value extends string> extends Omit<
  NativeProps<'div'>,
  'children' | 'aria-label' | 'aria-labelledby'
> {
  options: readonly AnswerOption<Value>[];
  /** The user pressed a button. This is the answer. */
  onAnswer: (value: Value) => void;
  /** The answer that is on its way. Its button shows that it works, and the others are off. */
  busy?: NoInfer<Value> | undefined;
  disabled?: boolean;
  /** How many letters the longest label has. Give it if the labels are elements. */
  letters?: number | undefined;
}

/** A group needs a name: the question. */
type Question =
  | { 'aria-label': string; 'aria-labelledby'?: undefined }
  | { 'aria-label'?: undefined; 'aria-labelledby': string };

export type AnswerButtonsProps<Value extends string = string> = AnswerButtonsBase<Value> & Question;

/** With longer words, or with a detail, the buttons stand below each other. */
const short = 36;

/**
 * The answers to one question: a press answers at once. Nothing is chosen before, and no arrow key sends an answer. If a
 * person must look at the choice again before they send it, use a `RadioGroup`.
 */
export const AnswerButtons = withRef(function AnswerButtons<Value extends string>(
  {
    options,
    onAnswer,
    busy,
    disabled = false,
    letters = longestOf(options),
    className,
    ...rest
  }: AnswerButtonsProps<Value>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const inLine = letters <= short && !options.some(({ detail }) => given(detail));
  return (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a fieldset is for form controls
      role="group"
      {...rest}
      ref={ref}
      className={cx('nd-offers', className)}
      data-line={inLine ? '' : undefined}
      data-marked={options.some(({ recommended }) => recommended) ? '' : undefined}
    >
      {options.map(({ value, label, detail, warning, recommended, disabled: off }) => {
        const works = value === busy;
        return (
          <button
            key={value}
            type="button"
            className="nd-offer nd"
            data-recommended={recommended ? '' : undefined}
            data-warning={given(warning) ? '' : undefined}
            aria-busy={works || undefined}
            // It keeps the focus, so that a screen reader says what happens.
            aria-disabled={works || undefined}
            disabled={!works && (disabled || off || busy !== undefined)}
            // The second press of a double click is for what stood here before.
            onClick={(event) => {
              if (!works && event.detail < 2) onAnswer?.(value);
            }}
          >
            <span className="nd-offer-words nd">
              <span className="nd-offer-label nd">{label}</span>
              {recommended ? (
                <>
                  {' '}
                  <Recommended className="nd-offer-mark nd" />
                </>
              ) : null}
              {given(warning) || given(detail) ? (
                <>
                  {' '}
                  <span className="nd-offer-detail nd">
                    {given(warning) ? <span className="nd-offer-warning nd">{warning}</span> : null} {detail}
                  </span>
                </>
              ) : null}
            </span>
            {works ? <Spinner /> : null}
          </button>
        );
      })}
    </div>
  );
});
