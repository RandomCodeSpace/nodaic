'use client';

import { createWords } from '@nodaic/ui/internal';

/** All words of the date controls. The names of days and months come from the locale. */
export interface DatesWords {
  date: string;
  time: string;
  calendar: string;
  openCalendar: string;
  previousMonth: string;
  nextMonth: string;
  today: string;
  selected: string;
  start: string;
  end: string;
  shortcuts: string;
  /** The letters for the form of a date, for example `DD/MM/YYYY`. */
  letters: { day: string; month: string; year: string };
  /** The text is not a date. */
  notDate: (form: string) => string;
  /** The day is before the minimum, after the maximum or not possible. */
  notPossible: string;
  wrongOrder: string;
}

export const datesEnglish: DatesWords = {
  date: 'Date',
  time: 'Time',
  calendar: 'Calendar',
  openCalendar: 'Open calendar',
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  today: 'Today',
  selected: 'selected',
  start: 'Start',
  end: 'End',
  shortcuts: 'Shortcuts',
  letters: { day: 'D', month: 'M', year: 'Y' },
  notDate: (form) => `Write the date as ${form}.`,
  notPossible: 'This day is not possible. Select a different day.',
  wrongOrder: 'The end is before the start.',
};

/** Gives the date controls below it their texts in a different language. */
export const { Translation: DatesTranslation, useWords: useDatesWords } = createWords(datesEnglish);
