import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';
import { ArrowDownIcon, ArrowUpIcon } from './icons.tsx';
import { toneOf, type Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface StatBase extends Omit<NativeProps<'dl'>, 'children'> {
  label: ReactNode;
  value: ReactNode;
  /** `small` is for some numbers in a narrow panel. */
  size?: 'medium' | 'small';
}

interface Change {
  /** How the value changed, for example "12% from last week". */
  change: ReactNode;
  /** Whether the change is good or bad. Up is not always good. */
  tone?: Tone;
}

type Changed =
  | { change?: never; tone?: never; direction?: never; directionLabel?: never }
  | (Change & { direction?: never; directionLabel?: never })
  | (Change & {
      /** Gives the change an arrow. A screen reader says the direction in words. */
      direction: 'up' | 'down';
      /** The word for the direction, instead of "Up" or "Down". */
      directionLabel?: string;
    });

export type StatProps = StatBase & Changed;

/** One important number with its name. */
export const Stat = withRef(function Stat(
  {
    label,
    value,
    size = 'medium',
    change,
    direction,
    directionLabel,
    tone = 'neutral',
    className,
    ...rest
  }: StatProps,
  ref: ForwardedRef<HTMLDListElement>,
): ReactElement {
  const Arrow = direction === 'down' ? ArrowDownIcon : ArrowUpIcon;
  return (
    <dl
      {...rest}
      ref={ref}
      className={cx('nd-stat', className)}
      data-size={size === 'small' ? 'small' : undefined}
    >
      <dt className="nd-part nd">{label}</dt>
      <dd className="nd-stat-value nd">{value}</dd>
      {change === undefined ? null : (
        <dd className="nd-stat-change nd" data-tone={toneOf(tone, 'neutral')}>
          {direction === 'up' || direction === 'down' ? (
            <>
              <Arrow />
              <span className="nd-hidden nd">{directionLabel ?? (direction === 'up' ? 'Up' : 'Down')} </span>
            </>
          ) : null}
          <span className="nd-part nd">{change}</span>
        </dd>
      )}
    </dl>
  );
});
