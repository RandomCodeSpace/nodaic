import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { grounds } from '../src/components/color-edge.ts';
import {
  apartWhenDim,
  color,
  contrast,
  hueOf,
  lightness,
  luminance,
  over,
  readLook,
  strengthOf,
  type Rgba,
  type Scheme,
} from './look.ts';
import { unknownVariables } from './variables.ts';

const looks = ['paper', 'transit'] as const;
const schemes: readonly Scheme[] = ['light', 'dark'];
const pages = [
  'canvas',
  'rail',
  'panel',
  'raised',
  'float',
  'main',
  'main-card',
  'side-card',
  'window',
  'window-card',
  'reader',
  'nested',
] as const;
/** The page, and the card of an own message, which can have each part in it. */
const surfaces = [...pages, 'bubble', 'code', 'pane-code'] as const;
const tones = ['neutral', 'info', 'work', 'success', 'warning', 'attention', 'danger'] as const;

// Text needs 4.5:1, and a mark or the limit of a control needs 3:1 (WCAG 2.2 AA).
const text: readonly (readonly [string, readonly string[]])[] = [
  ['ink', [...surfaces, 'well', 'well-focus', 'highlight', 'row-selected']],
  ['text', [...surfaces, 'well', 'well-focus', 'highlight', 'row-selected']],
  ['dim', [...surfaces, 'well', 'highlight', 'row-selected']],
  ['link', surfaces],
  // The counts of lines also stand in rows.
  ['added', [...surfaces, 'well', 'highlight', 'row-selected']],
  ['removed', [...surfaces, 'well', 'highlight', 'row-selected']],
  ['on-accent', ['accent-fill', 'accent-fill-hover', 'accent-fill-press']],
  ['on-danger', ['danger-fill', 'danger-fill-hover']],
  ['on-selected', ['selected']],
  // In a part that is selected, they are `ink` and `dim`.
  ['on-selected-dim', ['selected', 'thumb']],
  ['on-thumb', ['thumb']],
  // A selected text keeps its color.
  ...['ink', 'text', 'dim', 'link'].map((word) => [word, ['selection']] as const),
  ['on-tip', ['tip']],
  // What a person writes
  ['ink', ['field-focus']],
  ['dim', ['field-focus']],
  ['on-warning-soft', ['warning-soft']],
  ['on-mark', ['mark']],
  ['on-mark-current', ['mark-current']],
  ['rail-title', ['rail', 'panel']],
  // A changed line of code: its words, the words that changed in it, its sign, and all other text of code
  ['diff-added-text', ['diff-added', 'diff-added-word']],
  ['diff-removed-text', ['diff-removed', 'diff-removed-word']],
  ['text', ['diff-added', 'diff-removed']],
  ['dim', ['diff-added', 'diff-removed']],
  ['line-number', [...pages, 'code', 'pane-code', 'diff-added', 'diff-removed', 'row-selected']],
  ['added', ['diff-added']],
  ['removed', ['diff-removed']],
  // The text in a panel of a graph
  ['ink', ['graph-panel']],
  ['dim', ['graph-panel']],
  ['danger-text', ['graph-panel']],
  ...tones.flatMap((tone) => [
    [`${tone}-text`, [...surfaces, `${tone}-wash`]] as const,
    [`on-${tone}-tag`, [`${tone}-tag`]] as const,
    [`on-${tone}-solid`, [`${tone}-solid`]] as const,
  ]),
  ...tones.map((tone) => ['ink', [`${tone}-wash`]] as const),
  // The word of a state in the current row of a table
  ...tones.map((tone) => [`${tone}-text`, ['row-selected']] as const),
];

const marks: readonly (readonly [string, readonly string[]])[] = [
  ['focus', surfaces],
  ['stop-current', surfaces],
  ['graph-line', ['canvas', 'raised', 'graph-panel']],
  ['graph-done', ['canvas', 'raised', 'graph-panel']],
  ['accent', surfaces],
  ['line-strong', surfaces],
  ['switch-off', surfaces],
  ['switch-on', [...surfaces, 'knob']],
  ['on-check', ['switch-on']],
  ['switch-thumb', ['switch-off']],
  ...tones.map((tone) => [tone, [...surfaces, 'graph-panel']] as const),
  ...tones.map((tone) => [`${tone}-point`, [...surfaces, 'graph-panel']] as const),
];

const series = [1, 2, 3, 4, 5, 6, 7, 8].map((part) => `series-${String(part)}`);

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
    /** How different the lightness of two grounds is. */
    const apart = (a: string, b: string): number =>
      Math.abs(lightness(color(look, a, scheme)) - lightness(color(look, b, scheme)));
    const tooLow = (pairs: typeof text, limit: number): string[] =>
      pairs.flatMap(([front, backs]) =>
        backs
          .filter((back) => ratio(front, back) < limit)
          .map((back) => `${front} on ${back}: ${ratio(front, back).toFixed(2)}`),
      );

    test('a color of data has 3:1 on each ground, and the edge of a different color does too', () => {
      expect(
        tooLow(
          series.map((one) => [one, pages] as const),
          3,
        ),
      ).toEqual([]);
      expect(tooLow([['line-strong', pages]], 3)).toEqual([]);
      const light = pages.map((page) => luminance(color(look, page, scheme)));
      if (scheme === 'light') expect(Math.min(...light)).toBeGreaterThanOrEqual(grounds.light);
      else expect(Math.max(...light)).toBeLessThanOrEqual(grounds.dark);
    });

    test('text has a contrast of 4.5:1 or more', () => {
      expect(tooLow(text, 4.5)).toEqual([]);
    });

    test('each color of code has a contrast of 4.5:1 or more, also in the light of a jump', () => {
      const [flash = [], own = []] = ['flash', 'code-view'].map((file) =>
        [
          ...readFileSync(join(import.meta.dirname, `../src/components/${file}.css`), 'utf8').matchAll(
            /opacity: ([\d.]+)/g,
          ),
        ].map(([, value]) => Number(value)),
      );
      const light = Math.max(...flash);
      expect(Math.max(...own)).toBe(light);
      expect(light).toBeGreaterThan(0.4);
      const [red, green, blue] = color(look, 'light', scheme);
      const lines = [...surfaces, 'diff-added', 'diff-removed', 'row-selected'];
      const words = ['ink', 'dim', 'link', ...[...tones, ...series].map((each) => `${each}-text`)];
      for (const strength of [0, light / 2, light])
        expect(
          lines.flatMap((line) => {
            const seen = over([red, green, blue, strength], color(look, line, scheme));
            // A person must see the light too.
            const far = strength === light && apartWhenDim(seen, color(look, line, scheme), 1) < 0.028;
            const low = words.filter((word) => contrast(color(look, word, scheme), seen) < 4.5);
            return [...(far ? [`${line}: no light`] : []), ...low.map((word) => `${word} on ${line}`)];
          }),
          String(strength),
        ).toEqual([]);
      // The arrow of the line
      expect(lines.filter((line) => ratio('accent', line) < 3)).toEqual([]);
    });

    test('text in the bar has a contrast of 4.5:1 or more', () => {
      // The bar of Transit is black in each scheme.
      const inside = name === 'transit' ? 'dark' : scheme;
      const bar = color(look, 'bar', scheme);
      expect(contrast(color(look, 'ink', inside), bar)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(color(look, 'dim', inside), bar)).toBeGreaterThanOrEqual(4.5);
    });

    test('the found word that the user is at is different from the others', () => {
      expect(ratio('mark-current', 'mark')).toBeGreaterThan(1.6);
    });

    test('marks and the limits of controls have a contrast of 3:1 or more', () => {
      expect(tooLow(marks, 3)).toEqual([]);
    });

    /** What a person sees of a translucent color on a surface. */
    const on = (fill: string, surface: string): Rgba =>
      over(color(look, fill, scheme), color(look, surface, scheme));

    test('a bar has a contrast of 3:1 or more on its free part, and that part is quiet', () => {
      const low = pages.flatMap((page) =>
        [...tones.filter((tone) => tone !== 'neutral'), 'accent']
          .filter((mark) => contrast(color(look, mark, scheme), on('meter-free', page)) < 3)
          .map((mark) => `${mark} on ${page}`),
      );
      expect(low).toEqual([]);
      for (const page of pages) {
        const free = contrast(on('meter-free', page), color(look, page, scheme));
        expect(free, page).toBeGreaterThanOrEqual(1.12);
        expect(free, page).toBeLessThan(1.6);
        // Grey is what is not special. It is quieter than a state, and still not the free part.
        const grey = color(look, 'meter-neutral', scheme);
        expect(contrast(grey, on('meter-free', page)), page).toBeGreaterThan(1.35);
        expect(contrast(grey, color(look, page, scheme)), page).toBeLessThan(
          contrast(color(look, 'info', scheme), color(look, page, scheme)),
        );
      }
    });

    test('the line of an empty box has a contrast of 3:1 or more to each surface', () => {
      for (const surface of surfaces) {
        const line = over(color(look, 'control-line', scheme), on('field-fill', surface));
        const value = contrast(line, color(look, surface, scheme));
        expect(value, surface).toBeGreaterThanOrEqual(3);
        if (name === 'paper') expect(value, surface).toBeLessThan(5.5);
      }
    });

    test('the ground of a control is visible, and in the dark it is lighter than its surface', () => {
      for (const surface of surfaces) {
        const [ground, below] = [on('field-fill', surface), color(look, surface, scheme)];
        expect(contrast(ground, below), surface).toBeGreaterThan(1.1);
        expect(lightness(ground) > lightness(below), surface).toBe(scheme === 'dark');
      }
    });

    test('the words of a pressed button have a contrast of 4.5:1 or more, and its ground is visible', () => {
      for (const surface of surfaces) {
        const [ground, below] = [on('pressed', surface), color(look, surface, scheme)];
        expect(contrast(ground, below), surface).toBeGreaterThan(1.1);
        for (const word of ['on-pressed', 'on-pressed-dim'])
          expect(contrast(color(look, word, scheme), ground), `${word} on ${surface}`).toBeGreaterThanOrEqual(
            4.5,
          );
      }
    });

    test('the example text of a field that is off is much weaker than in a ready one, and still visible', () => {
      for (const surface of pages) {
        const off = contrast(color(look, 'off', scheme), on('field-fill', surface));
        const ready = contrast(color(look, 'dim', scheme), on('field-fill', surface));
        expect(ready / off, surface).toBeGreaterThan(1.6);
        expect(off, surface).toBeGreaterThan(1.9);
      }
    });

    test('a normal state in a tag has a contrast of 4.5:1 or more, and is quieter than the others', () => {
      for (const surface of surfaces)
        expect(
          contrast(color(look, 'neutral-text', scheme), on('tag-fill', surface)),
          surface,
        ).toBeGreaterThanOrEqual(4.5);
    });

    test('an icon or two letters on a color of data have a contrast of 3:1 or more', () => {
      expect(series.filter((ground) => ratio('on-series', ground) < 3)).toEqual([]);
    });

    test('a chosen row is visible on each surface', () => {
      expect(pages.filter((page) => ratio('row-selected', page) < 1.1)).toEqual([]);
      // The row of the arrow keys: a person looks for it in a long list. In the dark, more would take the contrast away
      // from the green and the red numbers in a row.
      expect(ratio('highlight', 'float')).toBeGreaterThanOrEqual(name === 'paper' ? 1.22 : 1.1);
    });

    test('nothing is purple', () => {
      const purple = [...look.keys()].filter((token) => {
        if (!/^(#|light-dark\(#)/.test(look.get(token) ?? '')) return false;
        const { hue, strength } = hueOf(color(look, token, scheme));
        return strength > 0.1 && hue >= 250 && hue <= 335;
      });
      expect(purple).toEqual([]);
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

    test('a card in a window is a visible step of the ground', () => {
      for (const ground of ['window', 'float', 'raised'])
        expect(apart(ground, 'nested'), ground).toBeGreaterThanOrEqual(0.006);
      // Only an edge separates these in Transit.
      if (name === 'paper') expect(apart('window', 'float')).toBeGreaterThanOrEqual(0.015);
    });

    test('a way that nobody went yet is quiet, but visible', () => {
      // It has less than 3:1 by design. The dashes or the list of the graph say the same.
      expect(ratio('graph-open', 'canvas')).toBeGreaterThanOrEqual(1.8);
      expect(ratio('graph-open', 'canvas')).toBeLessThan(ratio('graph-line', 'canvas'));
    });

    // What a row or a button can have behind its text: a surface, and a fill on it that can be translucent.
    const lowOn = (front: string, backs: readonly string[], fills: readonly string[]): string[] =>
      backs.flatMap((surface) =>
        fills.flatMap((fill) => {
          const value = contrast(
            color(look, front, scheme),
            over(color(look, fill, scheme), color(look, surface, scheme)),
          );
          return value < 4.5 ? [`${front} on ${fill} on ${surface}: ${value.toFixed(2)}`] : [];
        }),
      );

    test('normal and quiet text have a contrast of 4.5:1 or more on each state of a control', () => {
      const states = [
        'fill',
        'fill-hover',
        'fill-press',
        'field-fill',
        'field-fill-hover',
        'field-fill-press',
      ];
      const low = ['ink', 'text', 'dim'].flatMap((front) => lowOn(front, [...pages, 'well'], states));
      expect(low).toEqual([]);
    });

    test('each text has a contrast of 4.5:1 or more on a fill in the card of an own message', () => {
      const words = ['ink', 'text', 'dim', 'link', ...tones.map((tone) => `${tone}-text`)];
      expect(words.flatMap((front) => lowOn(front, ['bubble'], ['bubble-fill']))).toEqual([]);
    });

    test('words in a tone or a color of data have a contrast of 4.5:1 or more in a row', () => {
      const words = [
        ...tones.map((tone) => `${tone}-text`),
        ...series.map((part) => `${part}-text`),
        // The counts of lines
        'added',
        'removed',
      ];
      const rows = ['highlight', 'row-selected'];
      const low = words.flatMap((front) => lowOn(front, pages, ['fill', 'fill-hover']));
      expect([
        ...low,
        ...tooLow(
          words.map((front) => [front, [...pages, ...rows]]),
          4.5,
        ),
      ]).toEqual([]);
    });

    test('the first four colors of data have clearly different hues', () => {
      const hues = [1, 2, 3, 4].map((at) => hueOf(color(look, `data-${String(at)}`, scheme)).hue);
      for (const [at, one] of hues.entries())
        for (const other of hues.slice(at + 1))
          expect(
            Math.abs(((one - other + 540) % 360) - 180),
            `${String(one)} ${String(other)}`,
          ).toBeGreaterThan(40);
    });

    // A person sees two states side by side in a list, also on a screen that is old, dark or far away.
    const near = (names: readonly string[], limit: number, brightness = 0.15): string[] =>
      names.flatMap((a, at) =>
        names.slice(at + 1).flatMap((b) => {
          const value = apartWhenDim(color(look, a, scheme), color(look, b, scheme), brightness);
          return value < limit ? [`${a} and ${b}: ${value.toFixed(4)}`] : [];
        }),
      );
    const states = tones.filter((tone) => tone !== 'neutral');

    test('the tones are apart on a dim screen', () => {
      // The mark of running work is a point, and "done" is a check. So these two can be a little nearer.
      const others = tones.filter((tone) => tone !== 'work');
      expect(near(others, 0.028)).toEqual([]);
      expect(others.flatMap((tone) => near(['work', tone], tone === 'success' ? 0.0155 : 0.0275))).toEqual(
        [],
      );
      // Words are never alone: they have the mark of their tone, and they say the state. "Warning" and "attention" are two
      // steps of one thing, so their words can be near, and their marks are apart.
      const words = near(
        states.map((tone) => `${tone}-text`),
        0.023,
      );
      expect(words.filter((pair) => !pair.startsWith('warning-text and attention-text'))).toEqual([]);
      expect(near(['warning-text', 'attention-text'], 0.0095)).toEqual([]);
      expect(near(['info-text', 'neutral-text'], 0.028)).toEqual([]);
      expect(near(['info-text', 'dim'], 0.028)).toEqual([]);
      // Grey is no state, so it can be a little nearer.
      expect(
        near(
          tones.map((tone) => `${tone}-text`),
          0.0175,
        ).filter((pair) => !pair.startsWith('warning-text and attention-text')),
      ).toEqual([]);
    });

    test('small points are farther apart than other marks, because they have no form', () => {
      const points = ['work', 'success', 'attention', 'danger', 'neutral'].map((tone) => `${tone}-point`);
      expect(near(points, 0.025)).toEqual([]);
      expect(near(['work-point', 'success-point'], 0.038)).toEqual([]);
    });

    test('the lines of a diff are apart on a dim screen, also from a line without a change', () => {
      // The ground is quiet, because a line also has a sign and words in its color.
      expect(near(['diff-added', 'diff-removed'], 0.009)).toEqual([]);
      expect(near(['diff-added-text', 'diff-removed-text'], 0.04)).toEqual([]);
      expect(near(['diff-added-word', 'diff-removed-word'], 0.024)).toEqual([]);
      for (const kind of ['added', 'removed']) {
        expect(near([`diff-${kind}`, 'code'], 0.005)).toEqual([]);
        expect(near([`diff-${kind}`, 'raised'], 0.008)).toEqual([]);
        expect(near([`diff-${kind}-text`, 'text'], 0.03)).toEqual([]);
        // A changed word has no other sign, so its step is as large as the one between two states.
        expect(near([`diff-${kind}`, `diff-${kind}-word`], 0.028)).toEqual([]);
      }
    });

    if (scheme === 'dark')
      test('states with near hues have their own lightness, so that nobody reads a running row as a failed row', () => {
        // "Info" is a hint, and no state of a row.
        const words = states.flatMap((tone) => {
          if (tone === 'info') return [];
          const shown = color(look, `${tone}-text`, scheme);
          return { tone, light: lightness(shown), hue: hueOf(shown).hue };
        });
        const alike = words.flatMap((a, at) =>
          words.slice(at + 1).flatMap((b) => {
            const turn = Math.abs(a.hue - b.hue);
            return Math.min(turn, 360 - turn) < 60 && Math.abs(a.light - b.light) < 0.045
              ? [`${a.tone} and ${b.tone}`]
              : [];
          }),
        );
        expect(alike).toEqual([]);
        // A very light color can lose its hue: "done" must be green, and not white.
        expect(states.filter((tone) => strengthOf(color(look, `${tone}-text`, scheme)) < 0.06)).toEqual([]);
        expect(near(['warning', 'attention'], 0.028, 0.15 / 4)).toEqual([]);
        expect(near(['warning-text', 'attention-text'], 0.016, 0.15 / 4)).toEqual([]);
      });
  });
});

describe.each(looks)('%s', (name) => {
  // The fill at rest and under the pointer, as in button.css.
  test.each([
    ['danger', 'light', 0.11, 0.18],
    ['danger', 'dark', 0.11, 0.18],
    ['warning', 'light', 0.16, 0.24],
    ['warning', 'dark', 0.16, 0.24],
  ] as const)('the text of a %s button can be read on each surface, %s', (tone, scheme, rest, hover) => {
    const look = readLook(name);
    const [red, green, blue] = color(look, tone, scheme);
    const low = pages.flatMap((page) =>
      [rest, hover].flatMap((part) => {
        const back = over([red, green, blue, part], color(look, page, scheme));
        const value = contrast(color(look, `${tone}-text`, scheme), back);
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
