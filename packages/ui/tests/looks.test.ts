import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { color, contrast, over, readLook, type Scheme } from './look.ts';
import { unknownVariables } from './variables.ts';

const looks = ['paper', 'transit'] as const;
const schemes: readonly Scheme[] = ['light', 'dark'];
const pages = ['canvas', 'rail', 'panel', 'raised', 'float'] as const;
const tones = ['neutral', 'info', 'success', 'warning', 'danger'] as const;

// Text needs 4.5:1, and a mark or the limit of a control needs 3:1 (WCAG 2.2 AA).
const text: readonly (readonly [string, readonly string[]])[] = [
  ['ink', [...pages, 'well', 'well-focus', 'highlight', 'row-selected']],
  ['dim', [...pages, 'well', 'segmented', 'highlight', 'row-selected']],
  ['link', pages],
  ['on-accent', ['accent-fill', 'accent-fill-hover', 'accent-fill-press']],
  ['on-danger', ['danger-fill', 'danger-fill-hover']],
  ['on-selected', ['selected']],
  ['on-selected-dim', ['selected']],
  ['on-thumb', ['thumb']],
  ['on-mark', ['mark']],
  ['rail-title', ['rail', 'panel']],
  // The text in a panel of a graph
  ['ink', ['graph-panel']],
  ['dim', ['graph-panel']],
  ['danger-text', ['graph-panel']],
  ...tones.flatMap((tone) => [
    [`${tone}-text`, [...pages, `${tone}-wash`]] as const,
    [`on-${tone}-tag`, [`${tone}-tag`]] as const,
  ]),
  ...tones.map((tone) => ['ink', [`${tone}-wash`]] as const),
];

const marks: readonly (readonly [string, readonly string[]])[] = [
  ['focus', pages],
  ['stop-current', pages],
  ['graph-line', ['canvas', 'raised', 'graph-panel']],
  ['graph-done', ['canvas', 'raised', 'graph-panel']],
  ['accent', pages],
  ['line-strong', pages],
  ['switch-off', pages],
  ['switch-on', [...pages, 'knob']],
  ['on-check', ['switch-on']],
  ['switch-thumb', ['switch-off']],
  ...tones.map((tone) => [tone, [...pages, 'graph-panel']] as const),
];

const fills = ['fill', 'fill-hover', 'fill-press'] as const;

describe.each(looks)('%s', (name) => {
  const look = readLook(name);

  test('has the same tokens as the other look', () => {
    const optional = new Set(['dot-fill', 'graph-mark-fill']);
    const names = (tokens: Map<string, string>): string[] =>
      [...tokens.keys()].filter((token) => !optional.has(token)).toSorted();
    expect(names(look)).toEqual(names(readLook(name === 'paper' ? 'transit' : 'paper')));
  });

  describe.each(schemes)('%s', (scheme) => {
    const ratio = (front: string, back: string): number =>
      contrast(color(look, front, scheme), color(look, back, scheme));
    const tooLow = (pairs: typeof text, limit: number): string[] =>
      pairs.flatMap(([front, backs]) =>
        backs
          .filter((back) => ratio(front, back) < limit)
          .map((back) => `${front} on ${back}: ${ratio(front, back).toFixed(2)}`),
      );

    test('text has a contrast of 4.5:1 or more', () => {
      expect(tooLow(text, 4.5)).toEqual([]);
    });

    test('text in the bar has a contrast of 4.5:1 or more', () => {
      // The bar of Transit is black in each scheme.
      const inside = name === 'transit' ? 'dark' : scheme;
      const bar = color(look, 'bar', scheme);
      expect(contrast(color(look, 'ink', inside), bar)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(color(look, 'dim', inside), bar)).toBeGreaterThanOrEqual(4.5);
    });

    test('marks and the limits of controls have a contrast of 3:1 or more', () => {
      expect(tooLow(marks, 3)).toEqual([]);
    });

    test('the current stop stands out on the path', () => {
      // Paper has a quiet line. Transit has a strong line and a ring around each stop.
      if (name === 'paper') {
        expect(ratio('stop-fill', 'path-color')).toBeGreaterThanOrEqual(3);
      } else {
        expect(ratio('path-color', 'canvas')).toBeGreaterThanOrEqual(3);
        expect(ratio('stop-color', 'raised')).toBeGreaterThanOrEqual(3);
        expect(
          Math.max(ratio('stop-fill', 'canvas'), ratio('stop-fill', 'stop-current')),
        ).toBeGreaterThanOrEqual(3);
      }
    });

    test('the shade behind a dialog makes it stand out more', () => {
      const page = color(look, 'canvas', scheme);
      const dialog = color(look, 'float', scheme);
      const shaded = over(color(look, 'scrim', scheme), page);
      expect(contrast(dialog, shaded)).toBeGreaterThan(contrast(dialog, page));
    });

    test('a way that nobody went yet is quiet, but visible', () => {
      // It has less than 3:1 by design. The dashes or the list of the graph say the same.
      expect(ratio('graph-open', 'canvas')).toBeGreaterThanOrEqual(1.8);
      expect(ratio('graph-open', 'canvas')).toBeLessThan(ratio('graph-line', 'canvas'));
    });

    test('ink on a translucent fill has a contrast of 4.5:1 or more on each surface', () => {
      const low = pages.flatMap((page) =>
        fills.flatMap((fill) => {
          const back = over(color(look, fill, scheme), color(look, page, scheme));
          const value = contrast(color(look, 'ink', scheme), back);
          return value < 4.5 ? [`${fill} on ${page}: ${value.toFixed(2)}`] : [];
        }),
      );
      expect(low).toEqual([]);
    });
  });
});

describe.each(looks)('%s', (name) => {
  test.each(schemes)('the text of a danger button can be read on each surface, %s', (scheme) => {
    const look = readLook(name);
    const [red, green, blue] = color(look, 'danger', scheme);
    const low = pages.flatMap((page) =>
      // The fill at rest and under the pointer, as in button.css.
      [0.11, 0.18].flatMap((part) => {
        const back = over([red, green, blue, part], color(look, page, scheme));
        const value = contrast(color(look, 'danger-text', scheme), back);
        return value < 4.5 ? [`${String(part)} on ${page}: ${value.toFixed(2)}`] : [];
      }),
    );
    expect(low).toEqual([]);
  });
});

test('a class has its own rule in only one file', () => {
  const folder = join(import.meta.dirname, '../src/components');
  const owners = new Map<string, Set<string>>();
  for (const file of readdirSync(folder).filter((name) => name.endsWith('.css')))
    // A rule that starts with the class and has nothing else. It is two spaces deep, in its layer.
    for (const [, name = ''] of readFileSync(join(folder, file), 'utf8').matchAll(/^ {2}\.(nd-[\w-]+) \{/gm))
      owners.set(name, (owners.get(name) ?? new Set()).add(file));
  expect([...owners].filter(([, files]) => files.size > 1).map(([name]) => name)).toEqual([]);
});

test('each variable that a component reads has a value', () => {
  expect(unknownVariables()).toEqual([]);
});
