import { isoOf, toDate, today, type IsoDate } from './iso.ts';
import type { DatesWords } from './words.tsx';

// The regions where the week does not start on Monday (CLDR 48). Firefox 128 has no `getWeekInfo`, and
// the server and the browser must have the same result. A test compares the lists with `getWeekInfo`.
const sunday =
  'AG AS BD BR BS BT BU BW BZ CA CO DM DO ET GT GU HK HN ID IL IN IS JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY RH SA SG SV TH TT TW UM US VE VI WS YD YE ZA ZW';
const saturday = 'AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY';

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** The first day of the week: 0 is Sunday. */
export function firstWeekday(locale: string): Weekday {
  const region = new Intl.Locale(locale).maximize().region ?? '';
  if (region === '') return 1;
  if (sunday.includes(region)) return 0;
  if (saturday.includes(region)) return 6;
  return region === 'MV' ? 5 : 1;
}

export interface DateForm {
  format: (iso: IsoDate) => string;
  /** Reads what a person typed. It also reads the ISO form in each locale. */
  parse: (text: string) => IsoDate | undefined;
  /** How to write a date, for example `DD/MM/YYYY`. */
  hint: string;
}

const example = toDate('2026-12-29');

/** An ISO date is always Gregorian, so the calendar is too, also in Thailand and in Iran. */
export function formatter(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(locale, { ...options, calendar: 'gregory', timeZone: 'UTC' });
}

export function dateForm(locale: string, letters: DatesWords['letters']): DateForm {
  const format = formatter(locale, { year: 'numeric', month: '2-digit', day: '2-digit' });
  const parts = format.formatToParts(example);
  const order = parts.flatMap(({ type }) =>
    type === 'day' || type === 'month' || type === 'year' ? [type] : [],
  );
  const number = new Intl.NumberFormat(locale);
  const digits = Array.from({ length: 10 }, (_, digit) => number.format(digit));
  const latin = (text: string): string =>
    Array.from(text, (sign) => (digits.includes(sign) ? String(digits.indexOf(sign)) : sign)).join('');

  const parse = (typed: string): IsoDate | undefined => {
    const text = latin(typed);
    const numbers = text.match(/\d+/g) ?? [];
    const [only = ''] = numbers;
    // All in one piece, for example 29122026.
    if (numbers.length === 1 && only.length === 8) {
      let at = 0;
      const split = order.map((type) => only.slice(at, (at += type === 'year' ? 4 : 2)));
      return read(split, order);
    }
    if (numbers.length !== 3) return undefined;
    return read(numbers, only.length === 4 ? ['year', 'month', 'day'] : order);
  };

  return {
    format: (iso) => format.format(toDate(iso)),
    parse,
    hint: parts
      .map(({ type, value }) => {
        if (type === 'day' || type === 'month') return letters[type].repeat(2);
        // The sign for the direction of the text is not a thing to write.
        return type === 'year' ? letters.year.repeat(4) : value.replaceAll(/[\u200E\u200F]/g, '');
      })
      .join('')
      .trim(),
  };
}

function read(numbers: readonly string[], order: readonly ('day' | 'month' | 'year')[]): IsoDate | undefined {
  const part = (type: 'day' | 'month' | 'year'): string => numbers[order.indexOf(type)] ?? '';
  const year = part('year');
  if (year.length !== 2 && year.length !== 4) return undefined;
  return isoOf(
    year.length === 2 ? fullYear(Number(year)) : Number(year),
    Number(part('month')),
    Number(part('day')),
  );
}

/** Two digits are a year from 80 years ago to 19 years from now. */
function fullYear(short: number): number {
  const first = Number(today().slice(0, 4)) - 80;
  return first + ((((short - first) % 100) + 100) % 100);
}
