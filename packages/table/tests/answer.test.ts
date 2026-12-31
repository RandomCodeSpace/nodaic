import { describe, expect, test } from 'vitest';
import { toMarkdown, toSheet, toTsv } from '../src/answer/copy.ts';
import {
  choicesOf,
  filterFor,
  lanesOf,
  pageSize,
  untouched,
  viewOf,
  type View,
  type ViewState,
} from '../src/answer/core.ts';
import { showsOf } from '../src/answer/shows.ts';

const names = ['name', 'size', 'state', 'day'];
const columns = names.map((key, index) => ({
  key,
  kind: undefined,
  value: (row: unknown) => (Array.isArray(row) ? String(row[index] ?? '') : ''),
}));
const rows = [
  ['item 10', '12 KB', 'passed', '2026-02-01'],
  ['item 9', '', 'failed', '2026-01-01'],
  ['Item 1', '1 MB', 'passed', ''],
  ['café', '900 B', 'skipped', '2026-01-01 12:00'],
];

function view(state: Partial<ViewState>, all: readonly (readonly string[])[] = rows): View {
  return viewOf(all.length, lanesOf(columns, all, 'en'), { ...untouched, ...state }, 'en');
}

describe('the sort', () => {
  test('an empty cell is last in both directions, and the third step is the original order', () => {
    expect(view({ sort: { key: 'size', direction: 'ascending' } }).found).toEqual([3, 0, 2, 1]);
    expect(view({ sort: { key: 'size', direction: 'descending' } }).found).toEqual([2, 0, 3, 1]);
    expect(view({}).found).toEqual([0, 1, 2, 3]);
  });

  test('equal rows keep their order in both directions', () => {
    expect(view({ sort: { key: 'state', direction: 'ascending' } }).found).toEqual([1, 0, 2, 3]);
    expect(view({ sort: { key: 'state', direction: 'descending' } }).found).toEqual([3, 0, 2, 1]);
  });
});

describe('the filters', () => {
  test.each([
    ['a part of a text, without marks and large letters', 'name', { text: ' CAFE ' }, [3]],
    ['an empty text', 'name', { text: '  ' }, [0, 1, 2, 3]],
    ['choices', 'state', { values: ['failed', 'skipped'] }, [1, 3]],
    ['a range with the unit of most cells', 'size', { from: '1 KB', to: '' }, [0, 2]],
    ['half of a number', 'size', { from: '-', to: '' }, [0, 1, 2, 3]],
    ['a day with its times', 'day', { from: '2026-01-01', to: '2026-01-01' }, [1, 3]],
  ])('%s', (_, key, filter, found) => {
    const result = view({ filters: new Map([[key, filter]]) });
    expect(result.found).toEqual(found);
    expect(result.filtered.size).toBe(found.length === rows.length ? 0 : 1);
  });

  test('more filters work together', () => {
    const filters = new Map([
      ['state', { values: ['passed'] }],
      ['name', { text: '10' }],
    ]);
    expect(view({ filters }).found).toEqual([0]);
  });

  test('few different texts are a list with an empty one at its end', () => {
    const lane = lanesOf(columns, [...rows, ['x', '', '', '']], 'en')('state');
    const choices = choicesOf(lane, 'en');
    expect(choices).toEqual([
      { text: 'failed', count: 1 },
      { text: 'passed', count: 2 },
      { text: 'skipped', count: 1 },
      { text: '', count: 1 },
    ]);
    expect(filterFor(lane, choices)).toBe('choice');
    const other = lanesOf(columns, rows, 'en')('name');
    expect(filterFor(other, choicesOf(other, 'en'))).toBe('text');
    const size = lanesOf(columns, rows, 'en')('size');
    expect(filterFor(size, choicesOf(size, 'en'))).toBe('range');
  });
});

const keys = (state: Partial<ViewState>): string[] =>
  view({ group: 'state', ...state }).groups.map(
    ({ key, rows: members }) => `${key} ${String(members.length)}`,
  );

describe('the groups', () => {
  test('have the order of their first row, so a sort sorts them too', () => {
    expect(keys({})).toEqual(['passed 2', 'failed 1', 'skipped 1']);
    expect(keys({ sort: { key: 'state', direction: 'ascending' } })).toEqual([
      'failed 1',
      'passed 2',
      'skipped 1',
    ]);
    expect(keys({ sort: { key: 'size', direction: 'ascending' } })).toEqual([
      'skipped 1',
      'passed 2',
      'failed 1',
    ]);
  });

  test('a closed group shows only its head', () => {
    const lines = view({ group: 'state', folded: new Set(['passed']) }).lines;
    expect(lines.map((line) => (typeof line === 'number' ? line : line.key))).toEqual([
      'passed',
      'failed',
      1,
      'skipped',
      3,
    ]);
  });
});

const many = (count: number): string[][] =>
  Array.from({ length: count }, (_, index) => [`item ${String(index)}`, '1', index < 60 ? 'a' : 'b', '']);

describe('the pages', () => {
  test('start at 100 rows, and a page that is gone is the last one', () => {
    expect(view({}, many(99)).pages).toBe(1);
    expect(view({}, many(99)).lines).toHaveLength(99);
    const last = view({ page: 9 }, many(120));
    expect([last.page, last.pages, last.lines]).toEqual([
      3,
      3,
      Array.from({ length: 20 }, (_, index) => 100 + index),
    ]);
  });

  test('a group that continues has its head again', () => {
    const { lines } = view({ group: 'state', page: 2 }, many(120));
    expect(lines).toHaveLength(pageSize + 1);
    expect(lines[0]).toMatchObject({ key: 'a' });
  });
});

describe('a copy', () => {
  const lines = [
    ['Name', 'Note'],
    ['a|b', 'one\n two\tthree'],
    ['=1+1', '-5 %'],
  ];
  test('as TSV has one line for each row', () => {
    expect(toTsv(lines)).toBe('Name\tNote\na|b\tone two three\n=1+1\t-5 %');
  });
  test('for a spreadsheet runs no formula', () => {
    expect(toSheet(lines)).toBe("Name\tNote\na|b\tone two three\n'=1+1\t-5 %");
    expect(toSheet([['-2+3'], ['@a/b'], ['-1,234.5'], ['＝1']])).toBe("'-2+3\n'@a/b\n-1,234.5\n'＝1");
  });
  test('as Markdown keeps the columns', () => {
    expect(toMarkdown(lines)).toBe(
      '| Name | Note |\n| --- | --- |\n| a\\|b | one two three |\n| =1+1 | -5 % |',
    );
  });
});

const show = (head: string, cells: readonly string[]): string | undefined =>
  showsOf(
    ['Name', head],
    cells.map((cell, at) => [`row ${String(at)}`, cell]),
  )[1];

describe('what a column of texts can show', () => {
  test.each([
    ['states', 'Result', ['pass', 'Failed', '✅', ''], 'state'],
    ['a word that is no state', 'Result', ['pass', 'later'], undefined],
    ['one state alone', 'Result', ['pass', '-'], undefined],
    ['levels', 'Severity', ['High', 'critical', 'P3', ''], 'state'],
    ['levels of something else', 'Speed', ['High', 'Low'], undefined],
    ['levels and other words', 'Status', ['High', 'open'], undefined],
    ['shares', 'Share', ['25%', '75%'], 'bar'],
    ['times with different units', 'Time', ['812 ms', '41 s'], 'bar'],
    ['large numbers', 'Lines', ['212', '48', '1,007', '3'], 'bar'],
    ['a few numbers', 'Lines', ['212', '48'], undefined],
    ['small numbers', 'Files', ['1', '4', '2', '9'], undefined],
    ['numbers below zero', 'Change', ['-4%', '6%'], undefined],
    ['years', 'From', ['1999', '2004', '2010', '2026'], undefined],
    ['days', 'From', ['20260101', '20260102', '20260103', '20260104'], undefined],
    ['numbers of rows', 'Place', Array.from({ length: 120 }, (_, at) => String(at + 1)), undefined],
    ['names from numbers', 'Part', ['001', '200', '300', '400'], undefined],
    ['the number of a ticket', 'ticketId', ['2120', '4800', '1007', '3000'], undefined],
    ['only zeros', 'Share', ['0%', '0%'], undefined],
  ])('%s', (_, head, cells, wanted) => {
    expect(show(head, cells)).toBe(wanted);
  });

  test('a small table has one bar, and a very large one has none', () => {
    const row = ['a', '1 KB', '2 s'];
    expect(showsOf(['Name', 'Size', 'Time'], [row, row])).toEqual([undefined, 'bar', undefined]);
    expect(
      showsOf(
        ['Name', 'Size', 'Time'],
        Array.from({ length: 20 }, () => row),
      ),
    ).toEqual([undefined, 'bar', 'bar']);
    expect(
      showsOf(
        ['Name', 'Size', 'Time'],
        Array.from({ length: 501 }, () => row),
      ),
    ).toEqual([undefined, undefined, undefined]);
  });
});
