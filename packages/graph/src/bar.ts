// The buttons of a graph in a text. They must not lie on a node, so the first view knows their size before they are there.
import type { Bar } from './geometry.ts';
import { textWidth } from './text.ts';

let mouse: MediaQueryList | undefined;
let coarse: MediaQueryList | undefined;

/** The device has a mouse. With a finger alone, a graph in a text has no bar: two fingers zoom. This costs no layout. */
export const hasMouse = (): boolean => (mouse ??= matchMedia('(hover: hover)')).matches;

const buttonOf = (): number => ((coarse ??= matchMedia('(pointer: coarse)')).matches ? 2.75 : 1.75);

/** The bar with the zoom, a little larger than the CSS makes it. `fit` is the word on its last button. */
export function barOf(fit: string, rem: number): Bar {
  const button = buttonOf();
  const word = Math.max(button, (textWidth(fit, 13) * 1.15) / 16 + 1.25);
  return { width: (2 * button + word + 4.25) * rem, height: (button + 0.25) * rem, ...edges(rem) };
}

/** The button that brings the first view back. */
export function backOf(rem: number): Bar {
  const size = (buttonOf() + 0.25) * rem;
  return { width: size, height: size, ...edges(rem) };
}

/** `inset` and the place above the link of React Flow are also in the CSS. */
const edges = (rem: number): Pick<Bar, 'inset' | 'link' | 'least'> => ({
  inset: 0.5 * rem,
  link: 1.25 * rem,
  least: 11 * rem,
});
