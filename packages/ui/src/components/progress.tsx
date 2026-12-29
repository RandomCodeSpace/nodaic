import type { ForwardedRef, ReactElement } from 'react';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { toneOf, type Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface BarProps<Label extends string> extends Omit<NativeProps<'div'>, 'children' | 'role'> {
  /** What makes progress, or what the amount is, for a screen reader. */
  label: Name<Label>;
  max?: number;
  tone?: Tone;
  /** The value in words, for example "18 of 24 parts". */
  valueText?: string;
}

export interface ProgressProps<Label extends string = string> extends BarProps<Label> {
  /** Leave it out while the end is not known. */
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
}

/** An amount that can go up and down, for example a budget. */
export const Meter = withRef(function Meter<Label extends string>(
  props: MeterProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return <Track {...props} ref={ref} kind="meter" />;
});

const Track = withRef(function Track(
  {
    label,
    value,
    max = 100,
    tone = 'info',
    valueText,
    kind,
    className,
    ...rest
  }: ProgressProps & { kind: 'meter' | 'progressbar' },
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const now = value === undefined ? undefined : Math.min(max, Math.max(0, value));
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
    >
      {/* The width is an SVG attribute. A strict content policy blocks a style attribute, but not this. */}
      <svg
        className="nd-part"
        aria-hidden="true"
        focusable="false"
        width={now === undefined ? '30%' : `${String(max > 0 ? (now / max) * 100 : 0)}%`}
        height="100%"
      />
    </div>
  );
});
