import { describe, expect, test } from 'vitest';
import { Heights } from '../src/components/heights.ts';
import { timeOf } from './time.ts';

/** The same questions, answered in the slow and simple way. */
const slow = (sizes: readonly number[]) => ({
  before: (index: number) => sizes.slice(0, Math.max(index, 0)).reduce((sum, size) => sum + size, 0),
  at: (place: number) => {
    let sum = 0;
    const found = sizes.findIndex((size) => (sum += size) > place);
    return found === -1 ? Math.max(sizes.length - 1, 0) : found;
  },
});

function check(heights: Heights, sizes: readonly number[]): void {
  const right = slow(sizes);
  const total = right.before(sizes.length);
  expect([heights.count, heights.total]).toEqual([sizes.length, total]);
  for (const index of [-1, 0, 1, 127, 128, 129, 300, sizes.length - 1, sizes.length, sizes.length + 5])
    expect(heights.before(index), `before ${String(index)}`).toBe(right.before(index));
  for (const share of [-0.1, 0, 0.001, 0.3, 0.5, 0.999, 1, 1.2])
    expect(heights.at(total * share), `at ${String(share)}`).toBe(right.at(total * share));
}

describe('Heights', () => {
  test.each([0, 1, 127, 128, 129, 1000])('%i items', (count) => {
    const sizes = Array.from({ length: count }, (_, index) => 20 + ((index * 7) % 90));
    const heights = new Heights();
    heights.reset(count, (index) => sizes[index] ?? 0);
    check(heights, sizes);
    for (const [index, size] of [
      [0, 5],
      [count - 1, 700],
      [Math.floor(count / 2), 0],
      [count, 40],
    ] as const) {
      heights.set(index, size);
      if (index >= 0 && index < count) sizes[index] = size;
      expect(heights.get(index)).toBe(sizes[index] ?? 0);
      check(heights, sizes);
    }
  });

  test('takes a shorter and a longer list', () => {
    const heights = new Heights();
    for (const count of [900, 3, 0, 2000]) {
      heights.reset(count, () => 10);
      check(
        heights,
        Array.from({ length: count }, () => 10),
      );
    }
  });

  test('a list of 100,000 items is fast', () => {
    const heights = new Heights();
    heights.reset(100_000, () => 30);
    const time = timeOf(() => {
      for (let turn = 0; turn < 1000; turn += 1) {
        heights.set(99_900, turn);
        heights.at(heights.before(99_990));
      }
    });
    expect(time).toBeLessThan(200);
  });
});
