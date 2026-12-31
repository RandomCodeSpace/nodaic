'use client';

import { useMemo, type ForwardedRef, type ReactElement } from 'react';
import { useClock, type ClockText } from './clock.ts';
import { cx } from './cx.ts';
import { timeOf, type Moment } from './moment.ts';
import type { NativeProps } from './native-props.ts';
import { withRef } from './with-ref.ts';
import { useWords, type Words } from './words.tsx';

interface DurationBase extends Omit<NativeProps<'time'>, 'children' | 'dateTime' | 'role'> {
  /** Only the largest unit, for example "28m". */
  short?: boolean;
  /** Milliseconds below one second, for example "340ms". */
  precise?: boolean;
}

export type DurationProps = DurationBase &
  (
    | {
        /** A length of time that does not change, in milliseconds. */
        value: number;
        since?: never;
        until?: never;
      }
    | {
        value?: never;
        since?: never;
        /** A moment that comes. The text counts down to it: each second in the last minute, and before that each minute. */
        until: Moment;
      }
    | {
        value?: never;
        until?: never;
        /** The start of something that runs. The text then counts: each second in the first minute, and then each minute. */
        since: Moment;
      }
  );

/**
 * A length of time, for example "1m 12s". With `since`, it counts. All of them in a page use one clock, and a screen
 * reader does not say each second.
 */
export const Duration = withRef(function Duration(
  { value, since, until, short = false, precise = false, className, ...rest }: DurationProps,
  ref: ForwardedRef<HTMLTimeElement>,
): ReactElement {
  const moment = since ?? until;
  const live = moment !== undefined;
  return (
    <time
      {...rest}
      ref={ref}
      // A timer is a live region that is off.
      role={live ? 'timer' : undefined}
      dateTime={live ? undefined : `PT${String(Math.max(0, Math.round((value || 0) / 100) / 10))}S`}
      className={cx('nd-time', className)}
    >
      {live ? (
        <Running moment={timeOf(moment)} isDown={until !== undefined} short={short} />
      ) : (
        <Fixed value={value ?? 0} short={short} precise={precise} />
      )}
    </time>
  );
});

function Fixed({ value, short, precise }: { value: number; short: boolean; precise: boolean }): string {
  const words = useWords();
  const time = Math.max(0, value || 0);
  if (precise && time > 0 && time < 1000)
    return `${String(Math.max(1, Math.floor(time)))}${words.durationUnits.millisecond}`;
  // A step of an agent is often shorter than a second.
  if (short || time >= 10_000 || time === 0) return textOf(Math.floor(time / 1000), short, words);
  const seconds = Math.max(0.1, Math.floor(time / 100) / 10);
  return `${seconds.toLocaleString(words.locale)}${words.durationUnits.second}`;
}

const second = 1000;

function Running({ moment, isDown, short }: { moment: number; isDown: boolean; short: boolean }): string {
  const words = useWords();
  const text = useMemo<ClockText>(() => {
    // All texts change together, at a full second of the clock. Thus the browser draws them one time.
    const passed = (now: number): number => {
      const seconds = Math.floor(now / second) - Math.floor(moment / second);
      return Math.max(0, isDown ? -seconds : seconds) || 0;
    };
    return {
      read: (now) => textOf(steady(passed(now)), short, words),
      next: (now) => {
        const seconds = passed(now);
        if (isDown && seconds === 0) return Infinity;
        // A count down goes from "2m" to "1m" after one more second, and the other one after the complete minute.
        const rest = isDown ? (seconds % 60) + 1 : 60 - (seconds % 60);
        const pause = seconds < (isDown ? 61 : 59) ? 1 : rest;
        return (Math.floor(now / second) + pause) * second;
      },
    };
  }, [moment, isDown, short, words]);
  return useClock(text, textOf(0, short, words));
}

/** After a minute, nobody needs the seconds, and each change costs a picture. */
const steady = (seconds: number): number => (seconds < 60 ? seconds : seconds - (seconds % 60));

/** At most two units: "41s", "1m 12s", "2h 5m", "3d 4h". `short` takes the first one. */
function textOf(
  seconds: number,
  short: boolean,
  { durationUnits: units }: Pick<Words, 'durationUnits'>,
): string {
  const parts: [number, string][] = [
    [Math.floor(seconds / 86_400), units.day],
    [Math.floor(seconds / 3600) % 24, units.hour],
    [Math.floor(seconds / 60) % 60, units.minute],
    [seconds % 60, units.second],
  ];
  const first = Math.max(
    0,
    parts.findIndex(([amount], index) => amount > 0 || index === parts.length - 1),
  );
  return parts
    .slice(first, first + (short ? 1 : 2))
    .filter(([amount], index) => index === 0 || amount > 0)
    .map(([amount, unit]) => `${String(amount)}${unit}`)
    .join(' ');
}
