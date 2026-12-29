import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { addDays, isIsoDate, defaultShortcuts, datesEnglish, lastDays } from '../src/index.ts';
import { type IsoDate, isoOf, toDate, toIso, today } from '../src/iso.ts';
import { dateForm, firstWeekday } from '../src/locale.ts';

const { letters } = datesEnglish;

describe('ISO dates', () => {
  test('a value from a server must be a real day in the ISO form', () => {
    expect(isIsoDate('2000-02-29')).toBe(true);
    for (const value of [
      null,
      10,
      {},
      '1900-02-29',
      '31.12.2026',
      '2026-1-5',
      '2026-04-31',
      '2026-12-29T00:00Z',
    ]) {
      expect(isIsoDate(value)).toBe(false);
    }
  });

  test('a day that does not exist gives nothing', () => {
    expect(isoOf(2026, 2, 29)).toBeUndefined();
    expect(isoOf(2028, 2, 29)).toBe('2028-02-29');
    expect(isoOf(2026, 13, 1)).toBeUndefined();
    expect(isoOf(99, 1, 1)).toBe('0099-01-01');
  });

  // Each place has a day with a change of the clock at midnight, or a day that it left out.
  test.each(['Pacific/Apia', 'America/Sao_Paulo', 'Pacific/Kiritimati', 'Asia/Beirut', 'Pacific/Pago_Pago'])(
    'no day changes in %s',
    (zone) => {
      const before = process.env['TZ'];
      process.env['TZ'] = zone;
      try {
        for (let day: IsoDate = '2011-12-01'; day < '2012-01-31'; day = addDays(day, 1)) {
          expect(toIso(toDate(day))).toBe(day);
        }
        expect(addDays('2018-11-03', 1)).toBe('2018-11-04');
        const form = dateForm('en-GB', letters);
        expect(form.format('2011-12-30')).toBe('30/12/2011');
      } finally {
        if (before === undefined) delete process.env['TZ'];
        else process.env['TZ'] = before;
      }
    },
  );
});

describe('locales', () => {
  test('the first day of the week is the same as in the data of Node', () => {
    const names = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' });
    const signs = Array.from({ length: 26 }, (_, index) => String.fromCodePoint(65 + index));
    const wrong = signs
      .flatMap((first) => signs.map((second) => first + second))
      .filter((region) => region !== 'ZZ' && names.of(region) !== undefined)
      .filter((region) => {
        const locale = new Intl.Locale(`en-${region}`);
        if (!('getWeekInfo' in locale) || typeof locale.getWeekInfo !== 'function') return true;
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the types do not have it yet
        const { firstDay } = locale.getWeekInfo() as { firstDay: number };
        return firstDay % 7 !== firstWeekday(`en-${region}`);
      });
    expect(wrong).toEqual([]);
    expect(firstWeekday('en')).toBe(0);
    expect(firstWeekday('de')).toBe(1);
    expect(firstWeekday('ar-EG')).toBe(6);
  });

  test.each([
    ['en-US', '12/29/2026', 'MM/DD/YYYY'],
    ['en-GB', '29/12/2026', 'DD/MM/YYYY'],
    ['de', '29.12.2026', 'DD.MM.YYYY'],
    ['sv', '2026-12-29', 'YYYY-MM-DD'],
    ['th', '29/12/2026', 'DD/MM/YYYY'],
  ])('%s writes %s', (locale, text, hint) => {
    const form = dateForm(locale, letters);
    expect(form.format('2026-12-29')).toBe(text);
    expect(form.hint).toBe(hint);
  });

  test.each(['en-US', 'en-GB', 'de', 'sv', 'ja', 'ko', 'hu', 'bg', 'ar-EG', 'fa', 'he', 'th', 'lv'])(
    '%s reads what it writes, and the ISO form',
    (locale) => {
      const form = dateForm(locale, letters);
      expect(form.parse(form.format('2026-03-09'))).toBe('2026-03-09');
      expect(form.parse('2026-03-09')).toBe('2026-03-09');
    },
  );
});

describe('typed dates', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 11, 29, 12) });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test.each([
    ['29.12.2026', '2026-12-29'],
    ['1.2.26', '2026-02-01'],
    ['1 2 1999', '1999-02-01'],
    ['01.02.99', '1999-02-01'],
    ['29122026', '2026-12-29'],
    ['31.2.2026', undefined],
    ['12/29/2026', undefined],
    ['1.2', undefined],
    ['1.2.026', undefined],
    ['tomorrow', undefined],
    ['', undefined],
  ])('%j is %s', (typed, iso) => {
    expect(dateForm('de', letters).parse(typed)).toBe(iso);
  });

  test('the shortcuts include today', () => {
    expect(today()).toBe('2026-12-29');
    expect(lastDays(7).range('2026-12-29')).toEqual({ start: '2026-12-23', end: '2026-12-29' });
    const [, , , thisMonth, lastMonth] = defaultShortcuts;
    expect(thisMonth?.range('2026-03-15')).toEqual({ start: '2026-03-01', end: '2026-03-15' });
    expect(lastMonth?.range('2026-03-15')).toEqual({ start: '2026-02-01', end: '2026-02-28' });
  });
});
