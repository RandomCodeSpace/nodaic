import { describe, expect, test } from 'vitest';
import {
  addPage,
  dropItems,
  empty,
  hasMore,
  isConnected,
  joinEnd,
  keepLive,
  readFor,
  startAtChunk,
  startWith,
  surplus,
  withLive,
  type Page,
  type PageItem,
  type PageWindow,
} from '../src/components/page-window.ts';

const items = (from: number, to: number): PageItem[] =>
  Array.from({ length: to - from }, (_, at) => ({ id: `i${String(from + at)}` }));
const page = (from: number, to: number, total = 1000): Page<PageItem> => ({
  items: items(from, to),
  older: from > 0,
  newer: to < total,
});
const ids = (all: readonly PageItem[]): string[] => all.map(({ id }) => id);
const range = (window: PageWindow<PageItem>): string =>
  `${window.items[0]?.id ?? ''}-${window.items.at(-1)?.id ?? ''} (${String(window.items.length)})`;

const last = startWith(empty as PageWindow<PageItem>, page(976, 1000));

describe('pages', () => {
  test('come in at both sides', () => {
    const more = addPage(last, page(926, 976), 'older', 'i976');
    expect(range(more)).toBe('i926-i999 (74)');
    expect(hasMore(more, 'older')).toBe(true);
    expect(hasMore(more, 'newer')).toBe(false);
    const middle = startWith(last, page(500, 550));
    expect(range(addPage(middle, page(550, 600), 'newer', 'i549'))).toBe('i500-i599 (100)');
    expect(hasMore(addPage(startWith(last, page(20, 70)), page(0, 20), 'older', 'i20'), 'older')).toBe(false);
  });

  test('an old answer has no effect', () => {
    expect(addPage(last, page(400, 450), 'older', 'i450')).toBe(last);
    expect(addPage(startWith(last, page(0, 50)), page(926, 976), 'older', 'i976').items).toHaveLength(50);
  });

  test('an item is there only one time', () => {
    const more = addPage(last, page(930, 980), 'older', 'i976');
    expect(new Set(ids(more.items)).size).toBe(more.items.length);
    expect(range(more)).toBe('i930-i999 (70)');
  });

  test('leave a room when they go, and come back into it', () => {
    let window = startWith(last, page(500, 550));
    for (const from of [550, 600, 650])
      window = addPage(window, page(from, from + 50), 'newer', `i${String(from - 1)}`);
    expect(surplus(window.items, 'older')).toBe(50);
    window = dropItems(window, 'older', 50);
    expect(range(window)).toBe('i550-i699 (150)');
    expect(window.above).toEqual([{ first: 'i500', last: 'i549', count: 50 }]);
    window = addPage(window, page(500, 550), 'older', 'i550');
    expect(range(window)).toBe('i500-i699 (200)');
    expect(window.above).toEqual([]);
    expect(window.older).toBe(true);
  });

  test('a page can fill only a part of a room, or more than one', () => {
    let window = startWith(last, page(0, 200));
    for (let turn = 0; turn < 3; turn += 1) window = dropItems(window, 'older', 50);
    // The rooms have the items 0 to 49, 50 to 99 and 100 to 149.
    let next = addPage(window, page(126, 150), 'older', 'i150');
    expect(range(next)).toBe('i126-i199 (74)');
    expect(next.above).toHaveLength(3);
    expect(next.above[2]).toEqual({ first: 'i100', count: 26 });
    next = addPage(next, page(76, 126), 'older', 'i126');
    expect(next.above).toEqual([
      { first: 'i0', last: 'i49', count: 50 },
      { first: 'i50', count: 49 },
    ]);
    next = addPage(next, page(0, 76), 'older', 'i76');
    expect(range(next)).toBe('i0-i199 (200)');
    expect(hasMore(next, 'older')).toBe(false);
  });

  test('the server lost items: a room goes away with the last of them', () => {
    let window = startWith(last, page(0, 150, 150));
    window = dropItems(dropItems(window, 'older', 50), 'older', 50);
    // Items 50 to 99 are gone.
    window = addPage(window, page(0, 50), 'older', 'i100');
    expect(range(window)).toBe('i0-i149 (100)');
    expect(hasMore(window, 'older')).toBe(false);
  });

  test('a quick reader gets the page of a room, and all other rooms stay', () => {
    let window = startWith(last, page(0, 200));
    for (let turn = 0; turn < 3; turn += 1) window = dropItems(window, 'older', 50);
    const [, chunk] = window.above;
    if (!chunk) throw new Error('No chunk');
    expect(readFor(window, chunk)).toEqual({ before: 'i100' });
    const all = startAtChunk(window, page(50, 100), chunk, 'before');
    expect(range(all)).toBe('i50-i99 (50)');
    expect(all.above.map(({ first }) => first)).toEqual(['i0']);
    expect(all.below.map(({ first }) => first)).toEqual(['i100', 'i150']);
    expect(hasMore(all, 'older')).toBe(true);
    // The server gives fewer items than the room had.
    const some = startAtChunk(window, page(70, 100), chunk, 'before');
    expect(some.above.at(-1)).toEqual({ first: 'i50', count: 20 });
    const part = some.above.at(-1);
    expect(part && readFor(some, part)).toEqual({ before: 'i70' });
    const other = startAtChunk(window, page(50, 80), chunk, 'after');
    expect(other.above).toHaveLength(1);
    expect(other.below[0]).toEqual({ last: 'i99', count: 20 });
    // A room without a known neighbor after it, and one that is not there any more.
    const [, , newest] = all.below.length > 1 ? [0, 0, all.below[1]] : [];
    expect(newest && readFor(all, newest)).toEqual({ after: 'i149' });
    expect(startAtChunk(startWith(window, page(0, 50)), page(50, 100), chunk, 'before').items).toHaveLength(
      50,
    );
    expect(readFor(last, chunk)).toBeNull();
  });
});

describe('the newest items of the application', () => {
  test('replace the same ones, and new ones go to the end', () => {
    const live = [{ id: 'i999', text: 'now' }, { id: 'i1000' }];
    const shown = withLive(last, live);
    expect(shown).toHaveLength(25);
    expect(shown.at(-2)).toBe(live[0]);
  });

  test('stay when they leave at the start, and go when the application removes them', () => {
    const before = items(999, 1003);
    const next = keepLive(last, before);
    expect(ids(withLive(next, items(1002, 1004))).slice(-5)).toEqual([
      'i999',
      'i1000',
      'i1001',
      'i1002',
      'i1003',
    ]);
    expect(ids(withLive(next, items(999, 1001))).slice(-3)).toEqual(['i998', 'i999', 'i1000']);
  });

  test('a message gets its real id and stays the same one', () => {
    const before = [{ id: 'i999' }, { id: 'new', key: 'k1' }];
    const now = [{ id: 'i1000', key: 'k1' }, { id: 'i1001' }];
    const window = keepLive(last, before);
    expect(isConnected(window, now)).toBe(true);
    expect(ids(withLive(window, now)).slice(-3)).toEqual(['i999', 'i1000', 'i1001']);
  });

  test('do not show while the end is not in the page', () => {
    const middle = startWith(last, page(500, 550));
    expect(withLive(middle, items(999, 1001))).toBe(middle.items);
    expect(keepLive(middle, items(999, 1001))).toBe(middle);
  });

  test('a gap after a lost connection is known', () => {
    expect(isConnected(last, items(1010, 1012))).toBe(false);
    expect(isConnected(last, items(999, 1012))).toBe(true);
    expect(isConnected(last, [])).toBe(true);
    // The newest page came again: with an item in common, and without one.
    expect(range(joinEnd(last, page(990, 1014, 1014)))).toBe('i976-i1013 (38)');
    const other = joinEnd(last, page(1010, 1034, 1034));
    expect(range(other)).toBe('i1010-i1033 (24)');
    expect(other.start).toBe(last.start + 1);
  });
});

test('large items leave the page earlier', () => {
  const large = items(0, 60);
  expect(surplus(large, 'older')).toBe(0);
  expect(surplus(large, 'older', () => 100_000)).toBe(50);
  expect(surplus(items(0, 3), 'newer', () => 9_000_000)).toBe(2);
});
