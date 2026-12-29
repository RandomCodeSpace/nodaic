/** A day as text, for example `2026-12-29`. A `Date` is a moment, so a time zone can change its day. */
export type IsoDate = `${number}-${Month}-${Day}`;
export type Digit = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
type First = `0${Exclude<Digit, 0>}`;
type Month = First | '10' | '11' | '12';
type Day = First | `${1 | 2}${Digit}` | '30' | '31';

/** Check text from a server before using it as a date. JavaScript makes 2 March from 30 February. */
export function isIsoDate(value: unknown): value is IsoDate {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && toIso(date) === value;
}

export function isRange(value: DateRange | null): value is DateRange {
  return isIsoDate(value?.start) && isIsoDate(value?.end) && value.start <= value.end;
}

export interface DateRange {
  start: IsoDate;
  end: IsoDate;
}

/** The start of the day in UTC. All dates in this package are in UTC, on the server and in the browser. */
export function toDate(iso: IsoDate): Date {
  return new Date(`${iso}T00:00:00Z`);
}

export function toIso(date: Date): IsoDate {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- toISOString gives a padded month and day.
  return date.toISOString().slice(0, 10) as IsoDate;
}

function pad(value: number, length: number): string {
  return String(value).padStart(length, '0');
}

/** The ISO text of a day that exists, or undefined. */
export function isoOf(year: number, month: number, day: number): IsoDate | undefined {
  const iso = `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
  return isIsoDate(iso) ? iso : undefined;
}

/** The day that is this number of days later, or earlier with a negative number. */
export function addDays(iso: IsoDate, days: number): IsoDate {
  const date = toDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return toIso(date);
}

/** The day of today, at the place of the user. */
export function today(): IsoDate {
  const now = new Date();
  return isoOf(now.getFullYear(), now.getMonth() + 1, now.getDate()) ?? toIso(now);
}
