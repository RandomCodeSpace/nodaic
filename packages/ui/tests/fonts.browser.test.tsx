import { expect, test } from 'vitest';
import './setup.ts';

const range = (part: string): number[] => {
  const [from = 0, to = from] = part
    .replace(/^U\+/i, '')
    .split('-')
    .map((code) => Number.parseInt(code, 16));
  return Array.from({ length: to - from + 1 }, (_, at) => from + at);
};

// A font can mark a sign as an accent. A browser then draws it with no width, over the sign before it.
test('each visible sign of our fonts has a width', () => {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) throw new Error('The browser has no canvas.');
  const faces = [...document.fonts];
  expect(new Set(faces.map((face) => face.family.replaceAll(/["']/g, '')))).toEqual(
    new Set([
      'Figtree Variable',
      'JetBrains Mono Variable',
      'Overpass Variable',
      'Overpass Mono Variable',
      'Nodaic Icons',
    ]),
  );
  const flat = faces.flatMap((face) => {
    // The private characters have their own test in icons.browser.test.tsx.
    if (face.family.includes('Nodaic Icons')) return [];
    context.font = `${face.style} 100px ${face.family}`;
    return face.unicodeRange
      .split(',')
      .flatMap((part) => range(part.trim()))
      .map((code) => String.fromCodePoint(code))
      .filter((sign) => /[\p{L}\p{N}\p{P}\p{S}]/u.test(sign) && context.measureText(sign).width < 5)
      .map((sign) => `${face.family} ${face.style}: ${sign} U+${(sign.codePointAt(0) ?? 0).toString(16)}`);
  });
  expect(flat).toEqual([]);
});
