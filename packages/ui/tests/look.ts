import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export type Rgba = readonly [number, number, number, number];
export type Scheme = 'light' | 'dark';

/** Reads the `--nd-*` values from the CSS of a look. The CSS is the only source of the values. */
export function readLook(look: string): Map<string, string> {
  const css = readFileSync(join(import.meta.dirname, '../src/looks', `${look}.css`), 'utf8')
    // There, the system gives the colors.
    .replaceAll(/^  @media \(forced-colors: active\) \{.*?^  \}$/gms, '');
  return new Map(
    [...css.matchAll(/^\s*--nd-([\w-]+):\s*([^;]+);/gm)].map(([, name = '', value = '']) => [
      name,
      value.trim(),
    ]),
  );
}

export function color(look: Map<string, string>, name: string, scheme: Scheme): Rgba {
  const value = look.get(name);
  if (value === undefined) throw new Error(`The look has no --nd-${name}.`);
  const alias = /^var\(--nd-([\w-]+)\)$/.exec(value)?.[1];
  if (alias) return color(look, alias, scheme);
  const pair = /^light-dark\((#\w+),\s*(#\w+)\)$/.exec(value);
  const hex = pair ? pair[scheme === 'light' ? 1 : 2] : /^#\w+$/.exec(value)?.[0];
  if (!hex || (hex.length !== 7 && hex.length !== 9))
    throw new Error(`--nd-${name} is not a color: ${value}`);
  const part = (at: number): number => Number.parseInt(hex.slice(at, at + 2), 16);
  return [part(1), part(3), part(5), hex.length === 9 ? part(7) / 255 : 1];
}

/** The color that a person sees when `top` lies on `bottom`. */
export function over(top: Rgba, bottom: Rgba): Rgba {
  const mix = (index: 0 | 1 | 2): number => top[index] * top[3] + bottom[index] * (1 - top[3]);
  return [mix(0), mix(1), mix(2), 1];
}

function linear(value: number): number {
  const part = value / 255;
  return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
}

export function luminance([red, green, blue]: Rgba): number {
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}

/** The contrast ratio of WCAG 2. */
export function contrast(a: Rgba, b: Rgba): number {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].toSorted((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

/** A color in OKLab: its lightness, and two axes for its hue. The distance of two colors is what a person sees. */
function oklab(red: number, green: number, blue: number): readonly [number, number, number] {
  const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  return [
    0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
  ];
}

/** The lightness in OKLab, from 0 to 1. */
export function lightness([red, green, blue]: Rgba): number {
  return oklab(linear(red), linear(green), linear(blue))[0];
}

/** How strong a color is in OKLab. Grey has 0. */
export function strengthOf([red, green, blue]: Rgba): number {
  const [, x, y] = oklab(linear(red), linear(green), linear(blue));
  return Math.hypot(x, y);
}

/** How far two colors are apart on a dim screen: 1% of the light of the room comes back, and half the color is lost. */
export function apartWhenDim(a: Rgba, b: Rgba, brightness: number): number {
  const [first, second] = [a, b].map((shown) => {
    const seen = (at: 0 | 1 | 2): number => linear(shown[at]) * brightness + 0.01;
    const [light, x, y] = oklab(seen(0), seen(1), seen(2));
    return [light, x / 2, y / 2] as const;
  });
  return first && second ? Math.hypot(first[0] - second[0], first[1] - second[1], first[2] - second[2]) : 0;
}

/** The hue in degrees, and how strong the color is, from 0 (grey) to 1. */
export function hueOf([red, green, blue]: Rgba): { hue: number; strength: number } {
  const most = Math.max(red, green, blue);
  const range = most - Math.min(red, green, blue);
  if (range === 0) return { hue: 0, strength: 0 };
  let part = (red - green) / range + 4;
  if (most === red) part = (green - blue) / range;
  else if (most === green) part = (blue - red) / range + 2;
  return { hue: (part * 60 + 360) % 360, strength: range / 255 };
}
