/**
 * WCAG 1.4.11 wants a contrast of 3:1 for the shape of a control. These are the lightness of the darkest ground of a light
 * scheme and of the lightest ground of a dark one, in all looks. `looks.test.ts` checks them.
 */
export const grounds = { light: 0.79, dark: 0.025 } as const;

/** Where a color has nearly the lightness of the page, so that its mark needs an edge there. */
export function edgeOf(color: string): 'light' | 'dark' | 'both' | undefined {
  const digits = /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(color) ? color.slice(1) : undefined;
  // What the page below shows through, or a value with an error
  if (!digits) return 'both';
  const size = digits.length / 3;
  const [red = 0, green = 0, blue = 0] = [0, 1, 2].map((at) => {
    const part = digits.slice(at * size, (at + 1) * size);
    const value = Number.parseInt(size === 1 ? part + part : part, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const own = 0.2126 * red + 0.7152 * green + 0.0722 * blue + 0.05;
  if ((grounds.light + 0.05) / own < 3) return 'light';
  return own / (grounds.dark + 0.05) < 3 ? 'dark' : undefined;
}
