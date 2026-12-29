import type { ForwardedRef, ReactElement } from 'react';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import { toneOf, type Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface CountBase<Label extends string> extends NativeProps<'span'> {
  /**
   * What the mark means, for a screen reader, for example "3 new messages". With `false`, the name of the button in it
   * already says the number.
   */
  label: Name<Label> | false;
  tone?: Tone;
  /** `quiet` is for a number that asks for nothing, for example the place in a queue. */
  variant?: 'fill' | 'quiet';
}

type NumberOrDot =
  | {
      /** At 0, nothing shows. */
      count: number;
      /** A higher number shows as this number and a plus sign. */
      max?: number;
      dot?: false;
    }
  | {
      count?: number;
      max?: never;
      /** A dot without a number. */
      dot: true;
    };

export type CountProps<Label extends string = string> = CountBase<Label> & NumberOrDot;

/** A number or a dot on an icon or a button. Without children, it stands alone. */
export const Count = withRef(function Count<Label extends string>(
  {
    count,
    max = 99,
    dot = false,
    label,
    tone = 'danger',
    variant = 'fill',
    className,
    children,
    ...rest
  }: CountProps<Label>,
  ref: ForwardedRef<HTMLSpanElement>,
): ReactElement {
  const shown = dot ? count !== 0 : count !== undefined && count > 0;
  const mark = shown ? (
    <span
      className="nd-count-mark nd"
      data-tone={toneOf(tone, 'danger')}
      data-dot={dot || undefined}
      data-variant={variant === 'quiet' ? 'quiet' : undefined}
      aria-hidden="true"
    >
      {dot || count === undefined ? null : count > max ? `${String(max)}+` : count}
    </span>
  ) : null;
  return (
    <span {...rest} ref={ref} className={cx('nd-count', className)} data-on={children ? true : undefined}>
      {children}
      {shown ? (
        <>
          {children ? <span className="nd-count-place nd">{mark}</span> : mark}
          {label === false ? null : <span className="nd-hidden nd">{label}</span>}
        </>
      ) : null}
    </span>
  );
});
