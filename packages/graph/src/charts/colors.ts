// Gives each color of a foreign option a color of the look. A color often has a meaning, for example red for a fault, so
// its hue decides.
import { color as zrender } from 'echarts/core';
import type { Theme } from './theme.ts';

type Rgb = readonly [red: number, green: number, blue: number];

export function rgbOf(color: string): Rgb | null {
  const parsed: unknown = zrender.parse(color.trim());
  if (!Array.isArray(parsed)) return null;
  const [red, green, blue]: unknown[] = parsed;
  return typeof red === 'number' && typeof green === 'number' && typeof blue === 'number'
    ? [red, green, blue]
    : null;
}

export const hex = (rgb: Rgb): string =>
  `#${rgb
    .map((one) =>
      Math.round(Math.min(255, Math.max(0, one)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

const linear = (value: number): number => {
  const share = value / 255;
  return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
};

/** The hue in degrees and the strength of a color in OKLCH, where equal steps look equal. */
export function hueOf([red, green, blue]: Rgb): { hue: number; strength: number } {
  const [r, g, b] = [linear(red), linear(green), linear(blue)];
  const long = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const medium = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const short = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const x = 1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short;
  const y = 0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short;
  return { hue: ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360, strength: Math.hypot(x, y) };
}

const light = ([red, green, blue]: Rgb): number =>
  0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);

function contrast(a: Rgb, b: Rgb): number {
  const [low = 0, high = 0] = [light(a), light(b)].toSorted((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

/** A part of one color on another one. */
export function mix(top: string, bottom: string, share: number): string {
  const [a, b] = [rgbOf(top), rgbOf(bottom)];
  if (!a || !b) return top;
  const one = (at: 0 | 1 | 2): number => a[at] * share + b[at] * (1 - share);
  return hex([one(0), one(1), one(2)]);
}

/** The color for a text on this color: the one that is easier to read. */
export function onColor(fill: string, { ink, onData }: Pick<Theme, 'ink' | 'onData'>): string {
  const [ground, a, b] = [rgbOf(fill), rgbOf(ink), rgbOf(onData)];
  return ground && a && b && contrast(ground, a) < contrast(ground, b) ? onData : ink;
}

/** A name always gives the same number, so a series has the same color in each chart. */
export function hash(name: string): number {
  let value = 2166136261;
  for (const letter of name) value = Math.imul(value ^ (letter.codePointAt(0) ?? 0), 16777619);
  return value >>> 0;
}

/** Below this, a person sees grey. */
const grey = 0.04;

/** The hues with a meaning, in degrees. The other hues have none, and get the nearest color of the data. */
const meanings = [
  { tone: 'danger', from: 10, to: 40 },
  { tone: 'attention', from: 40, to: 68 },
  { tone: 'warning', from: 68, to: 112 },
  { tone: 'success', from: 130, to: 178 },
  { tone: 'info', from: 235, to: 300 },
] as const;

const apart = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);

/** The color of the look for a foreign color. The same color gives the same result, in each chart. */
export function colorFor(foreign: string, theme: Theme): string {
  const rgb = rgbOf(foreign);
  if (!rgb) return theme.series[hash(foreign.trim().toLowerCase()) % theme.series.length] ?? theme.ink;
  const { hue, strength } = hueOf(rgb);
  if (strength < grey) return theme.tones.neutral;
  const meaning = meanings.find(({ from, to }) => hue >= from && hue < to);
  if (meaning) return theme.tones[meaning.tone];
  let nearest = theme.tones.info;
  let least = Infinity;
  for (const color of theme.series) {
    const own = rgbOf(color);
    const distance = own ? apart(hueOf(own).hue, hue) : Infinity;
    if (distance < least) [nearest, least] = [color, distance];
  }
  return nearest;
}
