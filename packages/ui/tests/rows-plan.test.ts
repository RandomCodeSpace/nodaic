import { describe, expect, test } from 'vitest';
import {
  rowByLetters,
  rowPlanner,
  shownRow,
  type RowItem,
  type RowPiece,
  type RowSection,
} from '../src/components/rows-plan.ts';
import { holdOrder, holdRows } from '../src/components/steady-order.ts';

const row = (id: string, rows?: RowItem[]): RowItem => ({ id, title: id, rows });
const nothing: ReadonlySet<string> = new Set();
const names = (pieces: readonly RowPiece[]): unknown[] =>
  pieces.map((piece) => ('pieces' in piece ? [piece.kind, piece.tight, ...names(piece.pieces)] : piece.key));

describe('the plan of a list', () => {
  const sections: RowSection[] = [
    { id: 'pins', title: 'Pinned', look: 'tray', rows: [row('p')] },
    {
      id: 'all',
      title: 'All',
      folds: true,
      rows: [row('a', [row('b', [row('c')])]), row('d', []), row('e')],
    },
  ];

  test('a section can be closed at the start', () => {
    const closed: RowSection[] = [{ id: 'all', title: 'All', folds: true, open: false, rows: [row('a')] }];
    expect(names(rowPlanner()(closed, nothing, false).pieces)).toEqual([' all']);
    expect(names(rowPlanner()(closed, new Set([' all']), false).pieces)).toEqual([' all', 'a']);
  });

  test('puts a tray and cards on one ground each', () => {
    const { pieces, stops } = rowPlanner()(sections, new Set(['b']), true);
    expect(names(pieces)).toEqual([
      ['tray', false, ' pins', 'p'],
      ' all',
      ['card', false, 'a', 'b'],
      ['card', true, 'd'],
      'e',
    ]);
    expect(stops.map(({ stop, piece }) => [stop.key, piece])).toEqual([
      [' pins', ' pins tray'],
      ['p', ' pins tray'],
      [' all', ' all'],
      ['a', 'a card'],
      ['b', 'a card'],
      ['d', 'd card'],
      ['e', 'e'],
    ]);
  });

  test('without cards, rows below a row are closed at first', () => {
    const { stops } = rowPlanner()(sections, nothing, false);
    expect(stops.map(({ stop }) => stop.key)).toEqual([' pins', 'p', ' all', 'a', 'd', 'e']);
  });

  test('keeps the objects of what is the same', () => {
    const plan = rowPlanner();
    const first = plan(sections, nothing, true).pieces;
    const more = sections.map((one) =>
      one.id === 'all' ? Object.assign({}, one, { rows: [...one.rows, row('f')] }) : one,
    );
    const next = plan(more, nothing, true).pieces;
    expect(next.map((piece, at) => piece === first[at])).toEqual([true, false, true, true, true, false]);
  });

  test('finds the closed row that has a row in it', () => {
    const { stops } = rowPlanner()(sections, new Set(['b']), true);
    const keys = new Set(stops.map(({ stop }) => stop.key));
    expect(['c', 'b', 'e', 'x'].map((id) => shownRow(sections, keys, id))).toEqual([
      'b',
      'b',
      'e',
      undefined,
    ]);
  });

  test('finds a row by its first letters', () => {
    const list = ['Ada', 'Bell', 'Boole', 'Curie'].map((id) => row(id));
    const { stops } = rowPlanner()([{ id: '', title: '', rows: list }], nothing, false);
    const from = (at: number, letters: string): number => rowByLetters(stops, at, letters);
    expect([from(0, 'b'), from(1, 'b'), from(2, 'b'), from(1, 'BO'), from(3, 'x')]).toEqual([1, 2, 1, 2, 3]);
  });
});

const ids = (items: readonly { id: string }[]): string => items.map(({ id }) => id).join('');
const all = (text: string): { id: string }[] => text.split('').map((id) => ({ id }));

describe('the order while a person uses the list', () => {
  test.for([
    ['abc', 'cab', 'abc'],
    ['abc', 'xcab', 'xabc'],
    ['abc', 'cxa', 'axc'],
    ['abc', 'bca', 'abc'],
    ['', 'ab', 'ab'],
  ] as const)('held %s, now %s: %s', ([held, now, shown]) => {
    expect(ids(holdOrder(all(held), all(now)))).toBe(shown);
  });

  test('also below a row, and with the same objects if nothing moved', () => {
    const [held, now] = [[row('a', [row('b'), row('c')])], [row('a', [row('c'), row('b')])]];
    expect(ids(holdRows(held, now)[0]?.rows ?? [])).toBe('bc');
    expect(holdRows(held, held)).toBe(held);
  });
});
