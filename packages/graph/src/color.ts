// Finds the meaning of a foreign color, for charts and for diagrams. An author often uses a color to say something, for
// example red for a fault, so its hue decides.
import type { Tone } from '@nodaic/ui';

export type Rgb = readonly [red: number, green: number, blue: number];

const list =
  'aliceblue f0f8ff antiquewhite faebd7 aqua 00ffff aquamarine 7fffd4 azure f0ffff beige f5f5dc ' +
  'bisque ffe4c4 black 000000 blanchedalmond ffebcd blue 0000ff blueviolet 8a2be2 brown a52a2a ' +
  'burlywood deb887 cadetblue 5f9ea0 chartreuse 7fff00 chocolate d2691e coral ff7f50 cornflowerblue ' +
  '6495ed cornsilk fff8dc crimson dc143c cyan 00ffff darkblue 00008b darkcyan 008b8b darkgoldenrod ' +
  'b8860b darkgray a9a9a9 darkgreen 006400 darkgrey a9a9a9 darkkhaki bdb76b darkmagenta 8b008b ' +
  'darkolivegreen 556b2f darkorange ff8c00 darkorchid 9932cc darkred 8b0000 darksalmon e9967a ' +
  'darkseagreen 8fbc8f darkslateblue 483d8b darkslategray 2f4f4f darkslategrey 2f4f4f darkturquoise ' +
  '00ced1 darkviolet 9400d3 deeppink ff1493 deepskyblue 00bfff dimgray 696969 dimgrey 696969 ' +
  'dodgerblue 1e90ff firebrick b22222 floralwhite fffaf0 forestgreen 228b22 fuchsia ff00ff ' +
  'gainsboro dcdcdc ghostwhite f8f8ff gold ffd700 goldenrod daa520 gray 808080 green 008000 ' +
  'greenyellow adff2f grey 808080 honeydew f0fff0 hotpink ff69b4 indianred cd5c5c indigo 4b0082 ' +
  'ivory fffff0 khaki f0e68c lavender e6e6fa lavenderblush fff0f5 lawngreen 7cfc00 lemonchiffon ' +
  'fffacd lightblue add8e6 lightcoral f08080 lightcyan e0ffff lightgoldenrodyellow fafad2 lightgray ' +
  'd3d3d3 lightgreen 90ee90 lightgrey d3d3d3 lightpink ffb6c1 lightsalmon ffa07a lightseagreen ' +
  '20b2aa lightskyblue 87cefa lightslategray 778899 lightslategrey 778899 lightsteelblue b0c4de ' +
  'lightyellow ffffe0 lime 00ff00 limegreen 32cd32 linen faf0e6 magenta ff00ff maroon 800000 ' +
  'mediumaquamarine 66cdaa mediumblue 0000cd mediumorchid ba55d3 mediumpurple 9370db mediumseagreen ' +
  '3cb371 mediumslateblue 7b68ee mediumspringgreen 00fa9a mediumturquoise 48d1cc mediumvioletred ' +
  'c71585 midnightblue 191970 mintcream f5fffa mistyrose ffe4e1 moccasin ffe4b5 navajowhite ffdead ' +
  'navy 000080 oldlace fdf5e6 olive 808000 olivedrab 6b8e23 orange ffa500 orangered ff4500 orchid ' +
  'da70d6 palegoldenrod eee8aa palegreen 98fb98 paleturquoise afeeee palevioletred db7093 ' +
  'papayawhip ffefd5 peachpuff ffdab9 peru cd853f pink ffc0cb plum dda0dd powderblue b0e0e6 purple ' +
  '800080 red ff0000 rosybrown bc8f8f royalblue 4169e1 saddlebrown 8b4513 salmon fa8072 sandybrown ' +
  'f4a460 seagreen 2e8b57 seashell fff5ee sienna a0522d silver c0c0c0 skyblue 87ceeb slateblue ' +
  '6a5acd slategray 708090 slategrey 708090 snow fffafa springgreen 00ff7f steelblue 4682b4 tan ' +
  'd2b48c teal 008080 thistle d8bfd8 tomato ff6347 turquoise 40e0d0 violet ee82ee wheat f5deb3 ' +
  'white ffffff whitesmoke f5f5f5 yellow ffff00 yellowgreen 9acd32';
let names: Map<string, string> | undefined;

function named(name: string): string | undefined {
  if (!names) {
    const words = list.split(' ');
    names = new Map(
      words.flatMap((word, at) => (at % 2 === 0 ? [[word, words[at + 1] ?? ''] as const] : [])),
    );
  }
  return names.get(name);
}

function fromHsl(hue: number, saturation: number, light: number): Rgb {
  const part = (at: number): number => {
    const place = (at + hue / 30) % 12;
    const strength = saturation * Math.min(light, 1 - light);
    return Math.round((light - strength * Math.max(-1, Math.min(place - 3, 9 - place, 1))) * 255);
  };
  return [part(0), part(8), part(4)];
}

/** A color of CSS: a name, `#…`, `rgb()` or `hsl()`. The transparency has no meaning here. */
export function rgbOf(color: string): Rgb | null {
  const text = color.trim().toLowerCase();
  const digits = /^#([\da-f]{3,8})$/.exec(text)?.[1] ?? named(text);
  if (digits !== undefined) {
    const full = digits.length < 6 ? digits.replaceAll(/./g, '$&$&') : digits;
    const part = (at: number): number => Number.parseInt(full.slice(at, at + 2), 16);
    return [part(0), part(2), part(4)];
  }
  const [, name, inside = ''] = /^(rgb|hsl)a?\(([^()]*)\)$/.exec(text) ?? [];
  const parts = inside.split(/[\s,/]+/).filter(Boolean);
  const [a = Number.NaN, b = Number.NaN, c = Number.NaN] = parts.map((part) =>
    name === 'rgb' && part.endsWith('%') ? Number.parseFloat(part) * 2.55 : Number.parseFloat(part),
  );
  if (name === undefined || ![a, b, c].every(Number.isFinite)) return null;
  if (name === 'rgb') return [a, b, c];
  return fromHsl(
    ((a % 360) + 360) % 360,
    Math.min(1, Math.max(0, b / 100)),
    Math.min(1, Math.max(0, c / 100)),
  );
}

export const linear = (value: number): number => {
  const share = value / 255;
  return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
};

/** The lightness from 0 to 1, the hue in degrees and the strength of a color in OKLCH, where equal steps look equal. */
export function hueOf([red, green, blue]: Rgb): { light: number; hue: number; strength: number } {
  const [r, g, b] = [linear(red), linear(green), linear(blue)];
  const long = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const medium = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const short = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const x = 1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short;
  const y = 0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short;
  return {
    light: 0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    hue: ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360,
    strength: Math.hypot(x, y),
  };
}

/** Below this, a person sees grey. */
export const grey = 0.04;

/** The hues with a meaning, in degrees. */
export const meanings = [
  { tone: 'danger', from: 10, to: 40 },
  { tone: 'attention', from: 40, to: 68 },
  { tone: 'warning', from: 68, to: 112 },
  { tone: 'success', from: 130, to: 178 },
  { tone: 'info', from: 235, to: 300 },
] as const satisfies readonly { tone: Tone; from: number; to: number }[];

/** The tone of a part from styles such as `fill:#f96`. The last one counts, and the ground says more than the line. */
export function toneOfStyles(styles: readonly string[]): Tone | undefined {
  const values = new Map(
    styles.flatMap((style) => {
      const [name = '', ...value] = style.split(':');
      return value.length > 0 ? [[name.trim().toLowerCase(), value.join(':').trim()] as const] : [];
    }),
  );
  const tones = ['fill', 'stroke', 'color'].map((name) => toneFor(values.get(name)));
  return tones.find((tone) => tone !== undefined && tone !== 'neutral') ?? tones.find(Boolean);
}

/** No color at all, for example for a node without a ground. */
export const isClear = (color: string): boolean =>
  /^(?:transparent|none|inherit|currentcolor|#[\da-f]{3}0|#[\da-f]{6}00|(?:rgb|hsl)a\([^)]*,\s*0?\.?0*\))$/i.test(
    color.trim(),
  );

/**
 * The tone for a color of a diagram. A hue without a meaning gets the nearest tone that says nothing bad: a pink box is
 * not a fault. The result is undefined if this is no color.
 */
export function toneFor(color: string | undefined): Tone | undefined {
  const rgb = color === undefined || isClear(color) ? null : rgbOf(color);
  if (!rgb) return undefined;
  const { light, hue, strength } = hueOf(rgb);
  // White and black are the ground and the text of a page, and say nothing.
  if (strength < 0.012 && (light > 0.96 || light < 0.35)) return undefined;
  // Authors write very light colors for the ground of a box. Such a color is weak, but a person still sees its hue.
  if (strength < (light > 0.9 ? 0.012 : grey)) return 'neutral';
  const meaning = meanings.find(({ from, to }) => hue >= from && hue < to);
  if (meaning) return meaning.tone;
  if (hue >= 112 && hue < 130) return 'success';
  return hue < 10 && hue >= 0 ? 'danger' : 'info';
}
