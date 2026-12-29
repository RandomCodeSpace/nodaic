/** A day as text, for example `2026-12-29`. A `Date` is a moment, so a time zone can change its day. */
export type IsoDate = string;

export interface DateRange {
  start: IsoDate;
  end: IsoDate;
}

/** The start of the day in UTC. All dates in this package are in UTC, on the server and in the browser. */
export function toDate(iso: IsoDate): Date {
  return new Date(`${iso}T00:00:00Z`);
}

export function toIso(date: Date): IsoDate {
  return date.toISOString().slice(0, 10);
}

function pad(value: number, length: number): string {
  return String(value).padStart(length, '0');
}

/** The ISO text of a day that exists, or undefined. */
export function isoOf(year: number, month: number, day: number): IsoDate | undefined {
  const iso = `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
  const date = toDate(iso);
  // JavaScript makes 2 March from 30 February.
  return !Number.isNaN(date.getTime()) && toIso(date) === iso ? iso : undefined;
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
