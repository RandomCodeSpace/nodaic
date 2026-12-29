// Reads a value that nobody checked. A wrong type gives an empty value and no error.

export type Part = Record<string, unknown>;

export const isPart = (value: unknown): value is Part =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const part = (value: unknown): Part => (isPart(value) ? value : {});

export const items = (value: unknown): readonly unknown[] => (Array.isArray(value) ? value : []);

/** ECharts accepts one object or a list of them for each component. */
export const parts = (value: unknown): readonly Part[] =>
  Array.isArray(value) ? value.filter(isPart) : isPart(value) ? [value] : [];

/** A larger number breaks the calculation of a scale. */
const largest = 1e200;

/** A number that a chart can draw, or null. A text such as "12" is a number too, because ECharts reads it as one. */
export function numberOf(value: unknown): number | null {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof number === 'number' && Math.abs(number) < largest ? number : null;
}

export const textOf = (value: unknown): string =>
  typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '';

/** The value of one entry of `data`, which can be the value itself or an object with it. */
export const valueOf = (entry: unknown): unknown => (isPart(entry) ? entry['value'] : entry);
export const nameOf = (entry: unknown): string => (isPart(entry) ? textOf(entry['name']) : '');
