// Gives each color of a foreign option a color of the look. A color often has a meaning, for example red for a fault, so
// its hue decides.
import { grey, hueOf, linear, meanings, rgbOf, type Rgb } from '../color.ts';
import type { Tone } from '@nodaic/ui';
import type { Theme } from './theme.ts';
import type { ChartSeries } from './types.ts';

export const hex = (rgb: Rgb): string =>
  `#${rgb
    .map((one) =>
      Math.round(Math.min(255, Math.max(0, one)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

const light = ([red, green, blue]: Rgb): number =>
  0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);

function contrast(a: Rgb, b: Rgb): number {
  const [low = 0, high = 0] = [light(a), light(b)].toSorted((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

/** White letters are easier to read on it than black ones. */
export const isDark = (color: string): boolean => {
  const rgb = rgbOf(color);
  return rgb !== null && light(rgb) < 0.18;
};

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

/** The places of blue, green and teal. One series alone gets no color that looks like a warning or that is dull. */
const clear = [0, 1, 4] as const;
export const colorAlone = (name: string, { series, accent }: Pick<Theme, 'series' | 'accent'>): string =>
  series[clear[hash(name) % clear.length] ?? 0] ?? accent;

const apart = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);

/** The color of each series: of its tone, or of its place. If the one of its place looks like a tone, it gets the next free one. */
export function colorsOf(series: readonly ChartSeries[], theme: Theme): string[] {
  const own = series.map(({ tone }) => (tone === undefined ? undefined : toneIn(theme, tone)));
  const used = own.flatMap((color) => hueIn(color) ?? []);
  const isFree = (color: string): boolean => {
    const hue = hueIn(color);
    return hue === undefined || used.every((one) => apart(one, hue) >= likeness);
  };
  const places = theme.series.slice(0, series.length);
  const others = theme.series.slice(series.length).filter(isFree);
  return series.map(({ name }, at) => {
    const tint = own[at];
    if (tint !== undefined) return tint;
    if (series.length === 1) return colorAlone(name, theme);
    const color = places[at] ?? theme.accent;
    return isFree(color) ? color : (others.shift() ?? color);
  });
}

/** Two hues with fewer degrees between them look like one color in a thin line. */
const likeness = 25;

/** A wrong tone, for example from a server, has no color. */
const toneIn = ({ tones }: Theme, tone: Tone): string | undefined =>
  Object.hasOwn(tones, tone) ? tones[tone] : undefined;

/** The hue, if it is not a grey. */
function hueIn(color: string | undefined): number | undefined {
  const rgb = color === undefined ? null : rgbOf(color);
  const { hue, strength } = rgb ? hueOf(rgb) : { hue: 0, strength: 0 };
  return strength < grey ? undefined : hue;
}

/** The color of the look for a foreign color. A hue without a meaning gets the nearest color of the data. The same color gives the same result, in each chart. */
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
