import type { ForwardedRef, ReactElement } from 'react';
import { cx } from './cx.ts';
import type { Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface BarProps extends Omit<NativeProps<'div'>, 'children' | 'role'> {
  /** What makes progress, or what the amount is, for a screen reader. */
  label: string;
  max?: number;
  tone?: Tone;
  /** The value in words, for example "18 of 24 parts". */
  valueText?: string;
}

export interface ProgressProps extends BarProps {
  /** Leave it out while the end is not known. */
  value?: number;
}

/** How much of a task is done. */
export const Progress = withRef(function Progress(
  props: ProgressProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  return <Track {...props} ref={ref} kind="progressbar" />;
});

export interface MeterProps extends BarProps {
  value: number;
}

/** An amount that can go up and down, for example a budget. */
export const Meter = withRef(function Meter(
  props: MeterProps,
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
      data-tone={tone}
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
