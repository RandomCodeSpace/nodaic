import { describe, expect, test } from 'vitest';
import { edgeOf } from '../src/components/color-edge.ts';
import { color, contrast, readLook, type Rgba } from './look.ts';

test.each([
  ['#ffffff', 'light'],
  ['#fff', 'light'],
  ['#e8dcc0', 'light'],
  ['#ffd400', 'light'],
  ['#101010', 'dark'],
  ['#000', 'dark'],
  ['#777777', undefined],
  ['#157e5f', 'dark'],
  // Something shows through, or the value has an error.
  ['#157e5f80', 'both'],
  ['#1234', 'both'],
  ['#blue', 'both'],
])('%s has an edge in: %s', (value, edge) => {
  expect(edgeOf(value)).toBe(edge);
});

describe.each(['paper', 'transit'])('%s', (name) => {
  const look = readLook(name);
  test.each(['light', 'dark'] as const)('%s: a color without an edge has 3:1 on each ground', (scheme) => {
    const grounds = ['canvas', 'rail', 'raised', 'float', 'window', 'reader', 'nested'];
    const low: string[] = [];
    let free = 0;
    for (let red = 0; red < 256; red += 17)
      for (let green = 0; green < 256; green += 17)
        for (let blue = 0; blue < 256; blue += 17) {
          const hex = `#${[red, green, blue].map((part) => part.toString(16).padStart(2, '0')).join('')}`;
          if (edgeOf(hex) === scheme) continue;
          free += 1;
          const own: Rgba = [red, green, blue, 1];
          if (grounds.some((ground) => contrast(own, color(look, ground, scheme)) < 3)) low.push(hex);
        }
    expect(low).toEqual([]);
    expect(free).toBeGreaterThan(1000);
  });
});
