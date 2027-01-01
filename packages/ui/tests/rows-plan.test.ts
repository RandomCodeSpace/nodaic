import { describe, expect, test } from 'vitest';
import {
  rowByLetters,
  rowPlanner,
  shownRow,
  type RowItem,
  type RowPiece,
  type RowSection,
} from '../src/components/rows-plan.ts';
import { isBack, LeftRow, placeOf, withLeft, type Left } from '../src/components/rows-gone.ts';
import { holdOrder, holdRows, holdSections } from '../src/components/steady-order.ts';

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

  test('a section can be one card, and rows below a row are a tree in it', () => {
    const group: RowSection = { id: 'g', title: 'G', look: 'card', rows: [row('a', [row('b')]), row('c')] };
    const { pieces } = rowPlanner()([group, { ...group, id: 'empty', rows: [] }], nothing, true);
    expect(names(pieces)).toEqual([['group', false, ' g', 'a', 'b', 'c']]);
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

const tree = (sections: readonly RowSection[]): unknown[] => {
  const read = (rows: readonly RowItem[]): unknown[] =>
    rows.map(({ id, rows: below }) => (below ? [id, ...read(below)] : id));
  return sections.map((section) => [section.id, ...read(section.rows)]);
};

/** `Name: a b` has a title, `[Name]: a b` is a card, `{Name}: a b` a tray, and `name = a b` has no title. */
const listOf = (text: string): RowSection[] =>
  text.split(' | ').map((part) => {
    const [name = '', rest = ''] = part.split(/(?::| =) ?/);
    const id = name.replaceAll(/[[\]{}]/g, '');
    const section: RowSection = {
      id,
      title: part.includes(' =') ? '' : id,
      rows: rest
        .split(' ')
        .filter(Boolean)
        .map((one) => row(one)),
    };
    if (name.startsWith('[')) section.look = 'card';
    if (name.startsWith('{')) section.look = 'tray';
    return section;
  });
/** What stands below each other. The id of a section without a title is not on the screen. */
const onScreen = (sections: readonly RowSection[]): string =>
  sections
    .map(({ title, rows }) => [...(title ? [`${title}:`] : []), ...rows.map(({ id }) => id)].join(' '))
    .join(' | ');

describe('the order over all sections while a person uses the list', () => {
  test.for([
    ['a section moves', 'A: a | B: b | C: c', 'C: c | A: a | B: b', 'A: a | B: b | C: c'],
    ['a new section, and one that is gone', 'A: a | B: b', 'N: n | B: b', 'N: n | B: b'],
    ['a row goes to another section', 'W: a b | D: c', 'W: b | D: a c', 'W: a b | D: c'],
    ['the last row of a section goes', 'W: a | D: c', 'D: a c', 'W: a | D: c'],
    ['a new row at the top of a section', 'W: a b | D: c', 'D: x c a | W: y b', 'W: y a b | D: x c'],
    ['a card goes up between rows', 't = a b | [G]: g | tc = c', '[G]: g | t = a b c', 'a b | G: g | c'],
    ['a row goes up over a card', 't = a | [G]: g | tb = b', 't = b a | [G]: g', 'a | G: g | b'],
    ['rows and cards turn', 't = a | [G]: g h | tb = b', 't = b | [G]: h g | ta = a', 'a | G: g h | b'],
    ['a new row between', 't = a | [G]: g | tb = b', 't = n b a | [G]: g', 'n a | G: g | b'],
    // A card and a tray are places that a person gives, so these rows go there at once.
    ['a row joins a card', 't = a b | [G]: g', 't = b | [G]: g a', 'b | G: g a'],
    ['a row leaves a card', 't = a | [G]: g h', 't = h a | [G]: g', 'h a | G: g'],
    ['a row changes its card', '[F]: f x | [G]: g', '[F]: f | [G]: x g', 'F: f | G: x g'],
    ['a row comes into a tray', '{P}: p | A: a b', '{P}: b p | A: a', 'P: b p | A: a'],
    [
      'the title of the rows stays above them',
      'T: a | [G]: g | tb = b',
      '[G]: g | T: a b',
      'T: a | G: g | b',
    ],
  ] as const)('%s', ([, held, now, wanted]) => {
    expect(onScreen(holdSections(listOf(held), listOf(now), []))).toBe(wanted);
  });

  test('each section has an id of its own, and the next list finds the same places', () => {
    const held = holdSections(listOf('t = a | [G]: g | tb = b'), listOf('t = b a | [G]: g'), []);
    const own = held.map(({ id }) => id);
    expect(new Set(own).size).toBe(own.length);
    expect(onScreen(holdSections(held, listOf('[G]: g | t = b a'), []))).toBe('a | G: g | b');
  });

  test('a row that an action took away goes to its new place at once', () => {
    const [held, now] = [listOf('W: a b | D: c'), listOf('W: b | D: a c')];
    expect(onScreen(holdSections(held, now, [{ id: 'a' }]))).toBe('W: b | D: a c');
  });
});

describe('a row that left the list', () => {
  const how = { text: 'Settled', onUndo: (): void => undefined };
  const whole: RowSection[] = [
    { id: 'pins', title: 'Pinned', rows: [row('p')] },
    { id: 'all', title: 'All', rows: [row('a', [row('b'), row('c')]), row('d'), row('e')] },
  ];
  const leaves = (from: readonly RowSection[], id: string, undone = false): Left => {
    const place = placeOf(from, id);
    if (!place) throw new Error(`No ${id}`);
    return { ...place, inPlace: new LeftRow(place.row, false, how), until: 0, undone };
  };
  const [pins, rest] = whole;
  if (!pins || !rest) throw new Error('No sections');
  const without = (id: string): RowSection[] => [
    pins,
    { ...rest, rows: rest.rows.filter((one) => one.id !== id) },
  ];

  test('takes the place of the row, before and after the data has the change', () => {
    const left = leaves(whole, 'd');
    const shown = [
      ['pins', 'p'],
      ['all', ['a', 'b', 'c'], ' left d', 'e'],
    ];
    expect(tree(withLeft(whole, [left]))).toEqual(shown);
    expect(tree(withLeft(without('d'), [left]))).toEqual(shown);
    expect(withLeft(whole, [])).toBe(whole);
  });

  test('stands below its row, in an empty section, and after others that left', () => {
    expect(tree(withLeft([pins, { ...rest, rows: [row('a')] }], [leaves(whole, 'c')]))).toEqual([
      ['pins', 'p'],
      ['all', ['a', ' left c']],
    ]);
    expect(tree(withLeft([rest], [leaves(whole, 'p')]))[0]).toEqual(['pins', ' left p']);
    const first = leaves(whole, 'd');
    const second = leaves(withLeft(whole, [first]), 'e');
    expect(tree(withLeft(without('d'), [first, second]))[1]).toEqual([
      'all',
      ['a', 'b', 'c'],
      ' left d',
      ' left e',
    ]);
  });

  test('is a normal row again as soon as the data has it at its place or at a new one', () => {
    const left = leaves(whole, 'd', true);
    expect(isBack(without('d'), left)).toBe(false);
    const moved = [
      { ...pins, rows: [row('p'), row('d')] },
      { ...rest, rows: [] },
    ];
    // It was there when the person took it back, so the data did not answer yet.
    expect(isBack(moved, { ...left, from: 'pins' })).toBe(false);
    // It was nowhere then, so this is its new place.
    expect(isBack(moved, left)).toBe(true);
    expect(isBack(whole, left)).toBe(true);
    expect(withLeft(whole, [left])).toBe(whole);
  });
});
