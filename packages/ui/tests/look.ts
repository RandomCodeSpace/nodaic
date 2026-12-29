import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export type Rgba = readonly [number, number, number, number];
export type Scheme = 'light' | 'dark';

/** Reads the `--nd-*` values from the CSS of a look. The CSS is the only source of the values. */
export function readLook(look: string): Map<string, string> {
  const css = readFileSync(join(import.meta.dirname, '../src/looks', `${look}.css`), 'utf8');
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

function luminance([red, green, blue]: Rgba): number {
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}

/** The contrast ratio of WCAG 2. */
export function contrast(a: Rgba, b: Rgba): number {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].toSorted((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}
