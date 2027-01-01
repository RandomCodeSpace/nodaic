import type { ForwardedRef, ReactElement } from 'react';
import { MeterMark } from './meter-mark.tsx';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { oneOf } from './one-of.ts';
import { Spinner } from './spinner.tsx';
import { toneOf, type Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export type MeterSize = 'small' | 'medium' | 'large';

const sizes: readonly (MeterSize | undefined)[] = ['small', 'medium', 'large'];

interface BarProps<Label extends string> extends Omit<NativeProps<'div'>, 'children' | 'role'> {
  /** What makes progress, or what the amount is, for a screen reader. */
  label: Name<Label>;
  max?: number;
  tone?: Tone;
  /** The value in words, for example "18 of 24 parts". */
  valueText?: string;
  /** A second amount, for example a goal or a limit. A line across the bar shows it. */
  mark?: number;
  /** The word below the line of the `mark`. A screen reader does not say it, so put it into `valueText` too. */
  markText?: string;
}

export interface ProgressProps<Label extends string = string> extends BarProps<Label> {
  /** Leave it out while the end is not known. Then it is a `Spinner`. */
  value?: number;
}

/** How much of a task is done. */
export const Progress = withRef(function Progress<Label extends string>(
  props: ProgressProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return <Track {...props} ref={ref} kind="progressbar" />;
});

export interface MeterProps<Label extends string = string> extends BarProps<Label> {
  value: number;
  /** A height of 4, 6 or 8 px. Without it, the look sets the height. */
  size?: MeterSize;
}

/** An amount that can go up and down, for example a budget. */
export const Meter = withRef(function Meter<Label extends string>(
  { size, ...rest }: MeterProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return <Track {...rest} ref={ref} kind="meter" data-size={oneOf(size, sizes, undefined)} />;
});

const Track = withRef(function Track(
  {
    label,
    value,
    max = 100,
    tone = 'info',
    valueText,
    mark,
    markText,
    kind,
    className,
    ...rest
  }: ProgressProps & { kind: 'meter' | 'progressbar' },
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const now = value === undefined ? undefined : Math.min(max, Math.max(0, value));
  // Without an end, a mark has no place.
  const marked = mark !== undefined && now !== undefined && max > 0;
  return (
    <div
      {...rest}
      ref={ref}
      role={kind}
      aria-label={label}
      aria-valuemin={now === undefined ? undefined : 0}
      aria-valuemax={now === undefined ? undefined : max}
      aria-valuenow={now}
      aria-valuetext={valueText}
      className={cx('nd-progress', className)}
      data-tone={toneOf(tone, 'info')}
      data-endless={now === undefined || undefined}
      data-marked={marked ? '' : undefined}
    >
      {now === undefined ? (
        <Spinner />
      ) : (
        // The width is an SVG attribute. A strict content policy blocks a style attribute, but not this.
        <svg
          className="nd-progress-bar nd"
          aria-hidden="true"
          focusable="false"
          width={`${String(max > 0 ? (now / max) * 100 : 0)}%`}
          height="100%"
        />
      )}
      {marked ? <MeterMark place={mark / max} text={markText} /> : null}
    </div>
  );
});
