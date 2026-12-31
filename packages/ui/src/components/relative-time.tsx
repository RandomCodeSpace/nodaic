'use client';

import { useMemo, type ForwardedRef, type ReactElement } from 'react';
import { ago, day, hour, minutesTo, nextChange, week } from './ago.ts';
import { useClock, type ClockText } from './clock.ts';
import { cx } from './cx.ts';
import { timeOf, type Moment } from './moment.ts';
import type { NativeProps } from './native-props.ts';
import { Tooltip } from './tooltip.tsx';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface RelativeTimeProps extends Omit<NativeProps<'time'>, 'children' | 'dateTime'> {
  /** The moment: a `Date`, a number in milliseconds, or an ISO text. */
  date: Moment;
  /** The language, for example `de`. Without it, the `locale` of `Translation`. */
  locale?: string;
}

/**
 * How long ago something was, for example "5m ago". After a week, it is the date. The full date is in a tooltip. All of
 * them in a page use one clock.
 */
export const RelativeTime = withRef(function RelativeTime(
  { date, locale: given, className, ...rest }: RelativeTimeProps,
  ref: ForwardedRef<HTMLTimeElement>,
): ReactElement {
  const words = useWords();
  const locale = given ?? words.locale;
  const time = timeOf(date);
  const known = Number.isFinite(time);
  const iso = known ? new Date(time).toISOString() : undefined;
  const text = useMemo<ClockText>(
    () => ({ read: (now) => relative(time, now, locale), next: (now) => nextChange(time, now) }),
    [time, locale],
  );
  // The server does not know the time zone and the clock of the reader. So its HTML has the date in UTC.
  const shown = useClock(text, iso?.slice(0, 10) ?? '');
  return (
    <Tooltip text={known ? <FullDate time={time} locale={locale} /> : null} openOnPress>
      <time {...rest} ref={ref} dateTime={iso} className={cx('nd-time', className)}>
        {shown}
      </time>
    </Tooltip>
  );
});

/** A part of its own, so that only an open tooltip writes the date. */
function FullDate({ time, locale }: { time: number; locale: string }): string {
  return formatter(locale, 'full').format(time);
}

function relative(time: number, now: number, locale: string): string {
  if (!Number.isFinite(time)) return '';
  const distance = minutesTo(time, now);
  const size = Math.abs(distance);
  if (size === 0) return ago(locale, true).format(0, 'second');
  if (size < hour) return ago(locale).format(distance, 'minute');
  if (size < day) return ago(locale).format(Math.trunc(distance / hour), 'hour');
  if (size < week) return ago(locale).format(Math.trunc(distance / day), 'day');
  const sameYear = new Date(time).getFullYear() === new Date(now).getFullYear();
  return formatter(locale, sameYear ? 'day' : 'year').format(time);
}

const forms = {
  full: { dateStyle: 'full', timeStyle: 'short' },
  day: { day: 'numeric', month: 'short' },
  year: { day: 'numeric', month: 'short', year: 'numeric' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;

// It is slow to make one of these.
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(locale: string, form: keyof typeof forms): Intl.DateTimeFormat {
  const key = `${locale} ${form}`;
  const result = formatters.get(key) ?? new Intl.DateTimeFormat(locale, forms[form]);
  formatters.set(key, result);
  return result;
}
