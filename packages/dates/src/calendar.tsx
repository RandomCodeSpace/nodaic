'use client';

import { ChevronRightIcon, IconButton } from '@nodaic/ui';
import { cx, withRef } from '@nodaic/ui/internal';
import {
  useCallback,
  useMemo,
  useState,
  type ButtonHTMLAttributes,
  type ForwardedRef,
  type ReactElement,
} from 'react';
import { DayPicker, type DayPickerProps } from 'react-day-picker';
import { useToday, useValue } from './hooks.ts';
import { isIsoDate, toDate, toIso, type DateRange, type IsoDate } from './iso.ts';
import { firstWeekday, formatter } from './locale.ts';
import { useDatesWords, type DatesWords } from './words.tsx';
import type { ValueProps } from './value.ts';
import type { NativeProps } from '@nodaic/ui';

/** What the calendar and the pickers have in common. */
export interface DateLimits {
  min?: IsoDate;
  max?: IsoDate;
  /** Tells that a day is not possible, for example a holiday. */
  unavailable?: (day: IsoDate) => boolean;
  /** For the names, the form of a date and the first day of the week. */
  locale?: string;
  /** The day of today. Without it, the clock of the user gives the day after the page starts. */
  today?: IsoDate;
}

export type CalendarProps = DateLimits &
  ValueProps<IsoDate> &
  Omit<NativeProps<'div'>, 'defaultValue' | 'onChange' | 'children'> & {
    onValueChange?: (value: IsoDate) => void;
  };

/** One month, always visible. The arrow keys move the day, and Page Up and Page Down move the month. */
export const Calendar = withRef(function Calendar(
  {
    value: given,
    defaultValue = null,
    onValueChange,
    min,
    max,
    unavailable,
    locale,
    today,
    className,
    ...rest
  }: CalendarProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const text = useDatesWords();
  const [raw, setValue] = useValue<IsoDate | null>(given, defaultValue, (next) => {
    if (next) onValueChange?.(next);
  });
  const value = isIsoDate(raw) ? raw : null;
  return (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` has no name without a `legend`
      role="group"
      aria-label={text.calendar}
      {...rest}
      ref={ref}
      className={cx('nd-calendar', className)}
    >
      <Days {...dateLimits({ min, max, unavailable, locale, today })} value={value} onSelect={setValue} />
    </div>
  );
});

export type Limits = { [Name in keyof DateLimits]: DateLimits[Name] | undefined };

// Ignore an invalid limit. If the limits are reversed, neither is safe to apply.
export function dateLimits(limits: Limits): Limits {
  const min = isIsoDate(limits.min) ? limits.min : undefined;
  const max = isIsoDate(limits.max) ? limits.max : undefined;
  return min && max && min > max ? { ...limits, min: undefined, max: undefined } : { ...limits, min, max };
}

/** The user cannot select this day. */
export function isOff(day: IsoDate, { min, max, unavailable }: Limits): boolean {
  return Boolean((min && day < min) || (max && day > max) || unavailable?.(day));
}

interface OneDay extends Limits {
  value: IsoDate | null;
  onSelect: (value: IsoDate) => void;
}

/** The calendar of one day. */
export function Days({ value, onSelect, ...limits }: OneDay): ReactElement {
  return (
    <Months
      {...limits}
      shown={value}
      months={1}
      choice={{
        mode: 'single',
        required: true,
        selected: value ? toDate(value) : undefined,
        onSelect: (date) => {
          onSelect(toIso(date));
        },
      }}
    />
  );
}

interface TwoDays extends Limits {
  value: Partial<DateRange>;
  months: number;
  /** The end is undefined after the first press. */
  onSelect: (start: IsoDate, end: IsoDate | undefined) => void;
}

/** The calendar of a start and an end. */
export function RangeDays({ value, months, onSelect, ...limits }: TwoDays): ReactElement {
  // A press in the second month must not move the months.
  const [first] = useState(value.start ?? null);
  return (
    <Months
      {...limits}
      shown={first}
      months={months}
      choice={{
        mode: 'range',
        required: true,
        resetOnSelect: true,
        selected: {
          from: value.start ? toDate(value.start) : undefined,
          to: value.end ? toDate(value.end) : undefined,
        },
        onSelect: ({ from, to }) => {
          if (from) onSelect(toIso(from), to && toIso(to));
        },
      }}
    />
  );
}

type Choice =
  | Pick<
      Extract<DayPickerProps, { mode: 'single'; required: true }>,
      'mode' | 'required' | 'selected' | 'onSelect'
    >
  | Pick<
      Extract<DayPickerProps, { mode: 'range'; required: true }>,
      'mode' | 'required' | 'selected' | 'onSelect' | 'resetOnSelect'
    >;

interface MonthsProps extends Limits {
  /** The day that must be visible. */
  shown: IsoDate | null;
  months: number;
  choice: Choice;
}

function Months(props: MonthsProps): ReactElement {
  const { min, max, unavailable, locale = 'en', shown, months, choice } = props;
  const now = useToday(props.today);
  const text = useDatesWords();
  const [view, setView] = useState<{ shown: IsoDate | null; month: IsoDate | null }>({ shown, month: null });
  // A new value from outside moves the calendar to its month.
  if (view.shown !== shown) setView({ shown, month: null });
  const month = view.month ?? shown ?? (now && inside(now, min, max));
  const [rtl, setRtl] = useState(false);
  const readDirection = useCallback((element: HTMLDivElement | null) => {
    if (element) setRtl(getComputedStyle(element).direction === 'rtl');
  }, []);
  const words = useMemo(() => wordsFor(locale, text), [locale, text]);

  // Without a value, the server does not know the month.
  if (!month) return <div className="nd-calendar-room nd" />;
  return (
    <div ref={readDirection}>
      <DayPicker
        {...choice}
        {...words}
        timeZone="UTC"
        lang={locale}
        dir={rtl ? 'rtl' : 'ltr'}
        weekStartsOn={firstWeekday(locale)}
        today={toDate(now ?? '0001-01-01')}
        month={toDate(month)}
        onMonthChange={(date) => {
          setView({ shown, month: toIso(date) });
        }}
        startMonth={min ? toDate(min) : undefined}
        endMonth={max ? toDate(max) : undefined}
        disabled={(date) => isOff(toIso(date), { min, max, unavailable })}
        numberOfMonths={months}
        showOutsideDays={months === 1}
        fixedWeeks
        navLayout="around"
        components={components}
        classNames={classNames}
      />
    </div>
  );
}

function inside(day: IsoDate, min: IsoDate | undefined, max: IsoDate | undefined): IsoDate {
  if (min && day < min) return min;
  return max && day > max ? max : day;
}

/** The names and numbers of the locale. The library itself uses `date-fns`, which needs a file for each one. */
function wordsFor(locale: string, text: DatesWords): Pick<DayPickerProps, 'formatters' | 'labels'> {
  const caption = formatter(locale, { month: 'long', year: 'numeric' });
  const weekday = formatter(locale, { weekday: 'short' });
  const longWeekday = formatter(locale, { weekday: 'long' });
  const full = formatter(locale, { dateStyle: 'full' });
  const number = new Intl.NumberFormat(locale);
  return {
    formatters: {
      formatCaption: (date) => caption.format(date),
      formatWeekdayName: (date) => weekday.format(date),
      formatDay: (date) => number.format(date.getDate()),
    },
    labels: {
      labelGrid: (date) => caption.format(date),
      labelWeekday: (date) => longWeekday.format(date),
      labelDayButton: (date, { today, selected }) =>
        [today && text.today, full.format(date), selected && text.selected].filter(Boolean).join(', '),
      labelPrevious: () => text.previousMonth,
      labelNext: () => text.nextMonth,
    },
  };
}

function MonthButton({
  'aria-label': label = '',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement>): ReactElement {
  const { onClick, tabIndex, 'aria-disabled': off } = rest;
  return (
    <IconButton
      label={label}
      className={className ?? ''}
      onClick={onClick}
      tabIndex={tabIndex}
      aria-disabled={off}
    >
      {children}
    </IconButton>
  );
}

function Arrow({ orientation }: { orientation?: 'up' | 'down' | 'left' | 'right' }): ReactElement {
  return <ChevronRightIcon className={orientation === 'left' ? 'nd-calendar-left nd' : ''} />;
}

const components = { PreviousMonthButton: MonthButton, NextMonthButton: MonthButton, Chevron: Arrow };

const classNames = {
  root: 'nd-part nd',
  months: 'nd-calendar-months nd',
  month: 'nd-calendar-month nd',
  month_caption: 'nd-calendar-caption nd',
  button_previous: 'nd-calendar-previous nd',
  button_next: 'nd-calendar-next nd',
  month_grid: 'nd-calendar-grid nd',
  day: 'nd-day nd',
  day_button: 'nd-day-button nd',
  today: 'nd-day-today nd',
  outside: 'nd-day-outside',
  disabled: 'nd-day-off',
  selected: 'nd-day-on',
  range_start: 'nd-day-start',
  range_middle: 'nd-day-between',
  range_end: 'nd-day-end',
};
