import { addDays, type DateRange, type IsoDate } from './iso.ts';

export interface DateShortcut {
  label: string;
  range: (today: IsoDate) => DateRange;
}

/** The last days with today, for example 7 days from Monday to Sunday. */
export function lastDays(days: number, label = `Last ${String(days)} days`): DateShortcut {
  return { label, range: (today) => ({ start: addDays(today, 1 - days), end: today }) };
}

function firstOfMonth(iso: IsoDate): IsoDate {
  return addDays(iso, 1 - Number(iso.slice(8)));
}

export const defaultShortcuts: readonly DateShortcut[] = [
  lastDays(1, 'Today'),
  lastDays(7),
  lastDays(30),
  { label: 'This month', range: (today) => ({ start: firstOfMonth(today), end: today }) },
  {
    label: 'Last month',
    range: (today) => {
      const end = addDays(firstOfMonth(today), -1);
      return { start: firstOfMonth(end), end };
    },
  },
];
