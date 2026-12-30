export interface Scale {
  min: number;
  max: number;
  interval: number;
}

/** A drawing that is lower than this has room for only 2 or 3 parts. */
const low = 120;

export const partsIn = (height: number): readonly [least: number, most: number] =>
  height < low ? [2, 3] : [4, 6];

/** 0.1 + 0.2 is not 0.3, so each number is a multiple again. */
const multiple = (count: number, step: number): number => Number((count * step).toPrecision(12));

/** The smallest of 1, 2, 2.5 and 5 times a power of ten that is not below this. `whole`: no part of this number. */
function stepFor(least: number, whole: number): number {
  const size = 10 ** Math.floor(Math.log10(Math.max(least, whole)));
  const isRight = (step: number): boolean =>
    step >= Math.max(least, whole) * 0.999_999_999 && (whole === 0 || Number.isInteger(step / whole));
  return [1, 2, 2.5, 5, 10, 20, 50].map((one) => multiple(one, size)).find(isRight) ?? size * 100;
}

/**
 * The scales for axes that share their lines: with the least empty space, and with zero at the same line. Each range has zero
 * in it.
 */
export function scalesFor(
  ranges: readonly { min: number; max: number; whole?: number }[],
  [fewest, most]: readonly [number, number] = [4, 6],
): Scale[] {
  let best: Scale[] = [];
  let least = Infinity;
  for (let count = fewest; count <= most; count++)
    for (let below = 0; below <= count; below++) {
      if (ranges.some(({ min, max }) => (min < 0 && below === 0) || (max > 0 && below === count))) continue;
      let empty = 0;
      const scales = ranges.map(({ min, max, whole = 0 }): Scale => {
        // Only zeros: an axis from 0 to 1.
        const need = Math.max(min < 0 ? -min / below : 0, max > 0 ? max / (count - below) : 0);
        const interval = need > 0 ? stepFor(need, whole) : Math.max(whole, 0.25);
        empty += 1 - (max - min) / (count * interval);
        // Of two scales with the same space, the one with the shorter numbers is easier to read.
        if (!Number.isInteger(interval * 10 ** -Math.floor(Math.log10(interval)))) empty += 1e-6;
        return { min: multiple(-below, interval), max: multiple(count - below, interval), interval };
      });
      if (empty < least - 1e-9) [best, least] = [scales, empty];
    }
  return best;
}

/** A scale from zero, or from below the smallest number, to a round number. */
export function scaleFor(values: readonly number[], room?: readonly [number, number]): Scale {
  const min = values.reduce((least, value) => Math.min(least, value), 0);
  const max = values.reduce((most, value) => Math.max(most, value), 0);
  const [scale] = scalesFor([{ min, max }], room);
  return scale ?? { min: 0, max: 1, interval: 0.25 };
}
