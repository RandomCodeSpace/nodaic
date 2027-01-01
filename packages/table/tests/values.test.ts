import { describe, expect, test } from 'vitest';
import { comparer, extentOf, readColumn, stateOf, type ColumnKind } from '../src/values.ts';
import { timeOf } from '../../ui/tests/time.ts';

const kinds: readonly (readonly [ColumnKind, readonly string[]])[] = [
  ['number', ['1', '1,234.5', '−3', '', '—', '1e3']],
  ['number', ['12 345', '7']],
  ['unit', ['12 KB', '1.5 MB', '0', '900 B']],
  ['unit', ['1.2 s', '900 ms', '2m 5s', '1h']],
  ['unit', ['$12', '$1.2k']],
  ['unit', ['3 files', '1 file']],
  ['unit', ['12 MB/s', '900 KB/s']],
  ['unit', ['1.2M', '800', '15k']],
  ['percent', ['41 %', '-3%', '+5.5%', '0']],
  ['date', ['2026-12-30', '2026-01-02 14:05', '']],
  ['state', ['Passed', '✅ passed', 'failed', '⚠️ warning', 'Skipped', '❌']],
  ['path', ['src/app.ts', 'packages/ui/src/index.ts', '/etc/hosts']],
  ['unit', ['$1,200', '900', '—', '']],
  ['unit', ['900', '1,200 €', 'n/a', '€5']],
  ['unit', ['12 KB', '900', '3 MB']],
  ['unit', ['800', '', '12 ms']],
  ['percent', ['41 %', '12', '-']],
  ['unit', ['$1.2M', '900k', '15']],
  ['text', ['$12', '900', '€12']],
  ['text', ['$12', '900', '12 €']],
  ['text', ['$12', '3 KB']],
  ['text', ['12 %', '3 KB', '5']],
  ['text', ['12 KB/s', '3 KB', '5']],
  ['text', ['12 KB', '3 apples']],
  ['text', ['12 KB', '3 s']],
  ['text', ['$12', '€12']],
  ['text', ['3 of 5', '1 of 5']],
  ['text', ['3/5', '1/5']],
  ['text', ['v1.2.3', '12']],
  ['text', ['1.2.3', '1.10.0']],
  ['text', ['a word', 'src/app.ts']],
  ['text', ['', '—', 'n/a']],
  ['text', []],
];

describe('the kind of a column', () => {
  test.each(kinds)('%s: %j', (kind, texts) => {
    expect(readColumn(texts, 'en').kind).toBe(kind);
  });

  test('comes from all cells, also from the last one', () => {
    const texts = Array.from({ length: 500 }, (_, index) => String(index));
    expect(readColumn(texts, 'en').kind).toBe('number');
    expect(readColumn([...texts, 'many'], 'en').kind).toBe('text');
  });

  test('a given kind is stronger, and a text without a number is then empty', () => {
    const { kind, read } = readColumn(['12', 'unknown', '7'], 'en', 'number');
    expect([kind, read('12'), read('unknown')]).toEqual(['number', 12, undefined]);
    expect(readColumn(['1', '2'], 'en', 'text').read('1')).toBe('1');
  });
});

function order(texts: readonly string[], locale = 'en'): string[] {
  const { read } = readColumn(texts, locale);
  const compare = comparer(locale);
  return texts.toSorted((a, b) => compare(read(a) ?? '', read(b) ?? ''));
}

describe('the order', () => {
  test.each([
    ['item 9 is before item 10', ['item 10', 'item 9', 'item 1'], ['item 1', 'item 9', 'item 10']],
    ['sizes', ['1 GB', '900 B', '12 KB', '1 MB', '1 KiB'], ['900 B', '1 KiB', '12 KB', '1 MB', '1 GB']],
    ['times', ['2 min', '1.2 s', '900 ms', '1m 30s', '1h'], ['900 ms', '1.2 s', '1m 30s', '2 min', '1h']],
    ['a minus sign', ['3', '−10', '-2', '0'], ['−10', '-2', '0', '3']],
    ['short counts', ['1.2M', '900', '15k'], ['900', '15k', '1.2M']],
    ['a currency in some cells', ['$1,200', '900', '$30', '1,000'], ['$30', '900', '1,000', '$1,200']],
    ['a percentage in some cells', ['100', '41 %', '9'], ['9', '41 %', '100']],
    ['one unit in some cells', ['900', '12 ms', '100'], ['12 ms', '100', '900']],
    ['minutes in some cells', ['90', '5 m', '7'], ['5 m', '7', '90']],
    ['more units and a cell without one', ['3 MB', '900', '12 KB', '2 KB'], ['2 KB', '12 KB', '900', '3 MB']],
    ['a short count in some cells', ['15k', '900', '$1M'], ['900', '15k', '$1M']],
    ['versions', ['1.10.0', '1.9.2', '1.2.30'], ['1.2.30', '1.9.2', '1.10.0']],
    ['letters with marks', ['Zoe', 'Éva', 'Ada'], ['Ada', 'Éva', 'Zoe']],
  ])('%s', (_, texts, sorted) => {
    expect(order(texts)).toEqual(sorted);
  });

  test('numbers in the form of the language, and in English in each language', () => {
    expect(order(['1.234,5', '99,9', '2.000'], 'de')).toEqual(['99,9', '1.234,5', '2.000']);
    expect(order(['1.25 s', '900 ms'], 'de')).toEqual(['900 ms', '1.25 s']);
  });

  test('a language decides about the letters', () => {
    expect(order(['Zebra', 'Ärger'], 'de')).toEqual(['Ärger', 'Zebra']);
    expect(order(['Zebra', 'Ärger'], 'sv')).toEqual(['Zebra', 'Ärger']);
  });
});

test('a limit of a filter without a unit has the unit of most cells', () => {
  const sizes = readColumn(['12 KB', '15 KB', '2 MB'], 'en');
  expect([sizes.unit, sizes.bound('10'), sizes.bound('1 MB'), sizes.bound('x'), sizes.bound('')]).toEqual([
    'KB',
    10_000,
    1_000_000,
    undefined,
    undefined,
  ]);
  expect(readColumn([1, 2, 3], 'en').bound('2')).toBe(2);
  const money = readColumn(['$1,200', '900'], 'en');
  expect([money.unit, money.bound('1000'), money.bound('$50')]).toEqual(['$', 1000, 50]);
  expect(readColumn(['12 KB', '3 MB', 4], 'en').read(4)).toBe(4000);
});

test('zero is always between the smallest and the largest value of the bars', () => {
  expect(extentOf([5, undefined, 20])).toEqual({ from: 0, to: 20 });
  expect(extentOf([-5, 20, 'x', Number.NaN, Infinity])).toEqual({ from: -5, to: 20 });
  expect(extentOf([-5, -2])).toEqual({ from: -5, to: 0 });
});

test('names of objects in JavaScript are no state and no unit', () => {
  expect(stateOf('constructor')).toBeUndefined();
  expect(readColumn(['1 constructor', '2 toString'], 'en').kind).toBe('text');
});

test('a long text of a program costs no time', () => {
  const hard = [
    '1'.repeat(50_000),
    '1 '.repeat(20_000),
    'a/'.repeat(20_000),
    ' '.repeat(50_000),
    '-'.repeat(50_000),
  ];
  const time = timeOf(() => {
    for (const text of hard) readColumn([text, text], 'en');
  });
  expect(time).toBeLessThan(200);
});
