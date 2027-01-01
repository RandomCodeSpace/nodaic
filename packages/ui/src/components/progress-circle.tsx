import type { ForwardedRef, ReactElement } from 'react';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { Spinner, type SpinnerSize } from './spinner.tsx';
import { toneOf, type Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface ProgressCircleProps<Label extends string = string> extends Omit<NativeProps<'div'>, 'role'> {
  /** What makes progress, for a screen reader. */
  label: Name<Label>;
  /** Leave it out while the end is not known. Then it is a `Spinner` in the same place, without a text. */
  value?: number;
  max?: number;
  tone?: Tone;
  /** The value in words, for example "18 of 24 parts". */
  valueText?: string;
  /** 16, 24, 48 or 80 pixels. `xs` stands beside a word. `xs` and `s` have no text in the middle. */
  size?: 'xs' | 's' | 'm' | 'l';
}

/** The longest part of a ring that is not complete. The gap is then two pixels wide or more. */
const mostOf: Partial<Record<string, number>> = { xs: 95, s: 96, m: 98, l: 98.8 };

const spinnerOf: Partial<Record<string, SpinnerSize>> = { xs: 'small', s: 'medium' };

/** How much of a task is done, as a ring. Its children are a short text in the middle. */
export const ProgressCircle = withRef(function ProgressCircle<Label extends string>(
  {
    label,
    value,
    max = 100,
    tone = 'info',
    valueText,
    size = 'm',
    className,
    children,
    ...rest
  }: ProgressCircleProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const now = value === undefined ? undefined : Math.min(max, Math.max(0, value));
  const share = now !== undefined && max > 0 ? (now / max) * 100 : 0;
  // Round ends are longer than their part, so a ring that is nearly complete has straight ones and an open gap.
  const near = share > 90 && share < 100;
  // At 16 px, the first percent is half a pixel. It must look different from nothing.
  const least = size === 'xs' && share > 0 ? 4 : 0;
  const part = Math.max(least, near ? Math.min(mostOf[size] ?? 98, share) : share);
  return (
    <div
      {...rest}
      ref={ref}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `progress` element cannot be a ring
      role="progressbar"
      aria-label={label}
      aria-valuemin={now === undefined ? undefined : 0}
      aria-valuemax={now === undefined ? undefined : max}
      aria-valuenow={now}
      aria-valuetext={valueText}
      className={cx('nd-progress-circle', className)}
      data-tone={toneOf(tone, 'info')}
      data-size={size}
      data-endless={now === undefined || undefined}
    >
      {now === undefined ? (
        <Spinner size={spinnerOf[size] ?? 'large'} />
      ) : (
        <>
          {/* This radius gives a circle of 100 units, so the part is also the length of the line. */}
          <svg
            className="nd-progress-circle-ring nd"
            aria-hidden="true"
            focusable="false"
            viewBox="0 0 38 38"
          >
            <circle cx="19" cy="19" r="15.9155" />
            {part > 0 ? (
              <circle
                className="nd-progress-circle-value nd"
                data-near={near ? '' : undefined}
                cx="19"
                cy="19"
                r="15.9155"
                strokeDasharray={`${String(part)} 100`}
                transform="rotate(-90 19 19)"
              />
            ) : null}
          </svg>
          {children === undefined ? null : <span className="nd-progress-circle-text nd">{children}</span>}
        </>
      )}
    </div>
  );
});
