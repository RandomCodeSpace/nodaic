import { describe, expect, test } from 'vitest';
import { drawLinks, mostLanes, planLinks } from '../src/components/row-links-plan.ts';

const rows = ['a', 'b', 'c', 'd', 'e', 'f'];
const lanesOf = (links: Parameters<typeof planLinks>[1]): string[] =>
  planLinks(rows, links)
    .links.map(({ from, to, lane }) => `${rows[from] ?? ''}${rows[to] ?? ''} ${String(lane)}`)
    .toSorted();

describe('the lanes', () => {
  test('without a link that can show, there is none', () => {
    expect(planLinks(rows, []).lanes).toBe(0);
    expect(
      planLinks(rows, [
        { from: 'a', to: 'gone' },
        { from: 'gone', to: 'b' },
        { from: 'c', to: 'c' },
      ]).links,
    ).toEqual([]);
  });

  test('links that do not overlap share one, also if one ends where the next one starts', () => {
    expect(
      lanesOf([
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
        { from: 'd', to: 'f' },
      ]),
    ).toEqual(['ab 0', 'bc 0', 'df 0']);
  });

  test('a short link is beside the rows', () => {
    expect(
      lanesOf([
        { from: 'a', to: 'f' },
        { from: 'b', to: 'c' },
      ]),
    ).toEqual(['af 1', 'bc 0']);
  });

  test('links with the same start or the same end share one', () => {
    expect(
      planLinks(
        rows,
        rows.slice(1).map((to) => ({ from: 'a', to })),
      ).lanes,
    ).toBe(1);
    expect(
      planLinks(
        rows,
        rows.slice(1).map((from) => ({ from, to: 'a' })),
      ).lanes,
    ).toBe(1);
  });

  test('of two equal groups, the one with the same start keeps its line', () => {
    const plan = planLinks(rows, [
      { from: 'a', to: 'c' },
      { from: 'a', to: 'd' },
      { from: 'b', to: 'd' },
      { from: 'b', to: 'f' },
    ]);
    expect(plan.lanes).toBe(2);
  });

  test('a circle has two lines', () => {
    expect(
      lanesOf([
        { from: 'a', to: 'b' },
        { from: 'b', to: 'a' },
      ]),
    ).toEqual(['ab 0', 'ba 1']);
  });

  test('two equal links are one, with the stronger tone', () => {
    const { links } = planLinks(rows, [
      { from: 'a', to: 'b' },
      { from: 'a', to: 'b', tone: 'warning' },
      { from: 'a', to: 'b', tone: 'info' },
    ]);
    expect(links).toHaveLength(1);
    expect(links[0]?.tone).toBe('warning');
  });

  test('there are never too many, and the longest links have none', () => {
    const many = Array.from({ length: 40 }, (_, index) => index);
    // Each one is in the next one.
    const plan = planLinks(
      many,
      many.slice(0, 20).map((from) => ({ from, to: 39 - from })),
    );
    expect(plan.lanes).toBe(mostLanes);
    const free = plan.links.filter(({ lane }) => lane === undefined).map(({ from }) => from);
    expect(free.toSorted((a, b) => a - b)).toEqual(Array.from({ length: 15 }, (_, index) => index));
  });

  test('two lines in one lane never cover each other', () => {
    let seed = 7;
    const next = (below: number): number => {
      seed = (seed * 48_271) % 2_147_483_647;
      return seed % below;
    };
    for (let round = 0; round < 50; round += 1) {
      const plan = planLinks(
        Array.from({ length: 30 }, (_, index) => index),
        Array.from({ length: 25 }, () => ({ from: next(30), to: next(30) })),
      );
      for (const one of plan.links)
        for (const other of plan.links) {
          if (one.lane === undefined || one.lane !== other.lane) continue;
          if (one.from === other.from || one.to === other.to) continue;
          const [a, b] = [one.from * 2 + 1, one.to * 2].toSorted((x, y) => x - y);
          const [c, d] = [other.from * 2 + 1, other.to * 2].toSorted((x, y) => x - y);
          const apart = (b ?? 0) < (c ?? 0) || (d ?? 0) < (a ?? 0);
          // Two lines can meet through a third one with the same start or end.
          const joined = plan.links.some(
            (link) =>
              link.lane === one.lane &&
              ((link.from === one.from && link.to === other.to) ||
                (link.from === other.from && link.to === one.to)),
          );
          expect(apart || joined).toBe(true);
        }
    }
  });
});

test('a row without a place has no line, and the others stay', () => {
  const plan = planLinks(rows, [
    { from: 'a', to: 'b' },
    { from: 'a', to: 'c' },
  ]);
  const [drawing, ...others] = drawLinks(plan, plan.links, [10, 40], 1, false, true);
  expect(others).toEqual([]);
  expect(drawing?.arrows.match(/M/g)).toHaveLength(1);
  expect(drawLinks(plan, plan.links, [], 1, false, true)).toEqual([]);
  // Without rings, the line starts at the row.
  const [plain] = drawLinks(plan, plan.links, [10, 40], 1, false, false);
  expect(plain?.rings).toBe('');
  expect(plain?.curve).not.toBe(drawing?.curve);
});

test('a wrong value from JavaScript gives the normal look', () => {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the test is for a wrong value
  const [link] = planLinks(rows, [{ from: 'a', to: 'b', tone: 'purple' as 'info' }]).links;
  expect(link?.tone).toBe('neutral');
});
