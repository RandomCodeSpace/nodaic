// How long ago something was. All texts of a page change together, at a full minute.

const minute = 60_000;
/** These are in minutes. */
export const hour = 60;
export const day = 24 * hour;
export const week = 7 * day;

/** From now to this moment, in minutes. It is less than nothing for the past, and takes the middle of the present minute. */
export const minutesTo = (time: number, now: number): number =>
  Math.round((time - (Math.floor(now / minute) * minute + minute / 2)) / minute);

/** When a text can be different: each minute in the first hour, then more seldom. After `last` minutes, never. */
export function nextChange(time: number, now: number, last = week): number {
  if (!Number.isFinite(time)) return Infinity;
  const distance = minutesTo(time, now);
  if (distance < -last) return Infinity;
  const size = Math.abs(distance);
  const pause = minute * (size < hour ? 1 : size < day ? 10 : hour);
  return (Math.floor(now / pause) + 1) * pause;
}

// A page can have a thousand times, and it is slow to make one of these.
const formats = new Map<string, Intl.RelativeTimeFormat>();

export function ago(locale: string, now = false): Intl.RelativeTimeFormat {
  const key = `${locale} ${String(now)}`;
  // `auto` says "now". For days it also says "yesterday", and that can be wrong after 30 hours.
  const result =
    formats.get(key) ??
    new Intl.RelativeTimeFormat(locale, { numeric: now ? 'auto' : 'always', style: 'narrow' });
  formats.set(key, result);
  return result;
}
