import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';
import { ArrowDownIcon, ArrowUpIcon } from './icons.tsx';
import type { Tone } from './tone.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface StatProps extends Omit<NativeProps<'dl'>, 'children'> {
  label: ReactNode;
  value: ReactNode;
  /** How the value changed, for example "12% from last week". */
  change?: ReactNode;
  /** Gives the change an arrow. A screen reader says the direction in words. */
  direction?: 'up' | 'down';
  /** The word for the direction, instead of "Up" or "Down". */
  directionLabel?: string;
  /** Whether the change is good or bad. Up is not always good. */
  tone?: Tone;
}

/** One important number with its name. */
export const Stat = withRef(function Stat(
  { label, value, change, direction, directionLabel, tone = 'neutral', className, ...rest }: StatProps,
  ref: ForwardedRef<HTMLDListElement>,
): ReactElement {
  const Arrow = direction === 'down' ? ArrowDownIcon : ArrowUpIcon;
  return (
    <dl {...rest} ref={ref} className={cx('nd-stat', className)}>
      <dt className="nd-part">{label}</dt>
      <dd className="nd-stat-value">{value}</dd>
      {change === undefined ? null : (
        <dd className="nd-stat-change" data-tone={tone}>
          {direction ? (
            <>
              <Arrow />
              <span className="nd-hidden">{directionLabel ?? (direction === 'up' ? 'Up' : 'Down')} </span>
            </>
          ) : null}
          <span className="nd-part">{change}</span>
        </dd>
      )}
    </dl>
  );
});
