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

/**
 * Whole numbers below such a name count nothing: they are a year, an id or a code. So they get no sign for thousands,
 * and 2026 stays 2026.
 */
export const isPlainName = (name: string): boolean =>
  /(?:^|[^a-z])(?:years?|ids?|pid|codes?|zip|ports?|jahr|année|año)(?:$|[^a-z])/i.test(name) ||
  /[a-z]I[Dd]s?$/.test(name);

export const textOf = (value: unknown): string =>
  typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '';

/** Also a value that has others in it, for a place that shows only text. */
export function allText(value: unknown, depth = 0): string {
  if (typeof value === 'boolean') return String(value);
  if (typeof value !== 'object' || value === null) return textOf(value);
  if (depth > 3) return '…';
  return (
    Array.isArray(value)
      ? value.map((one: unknown) => allText(one, depth + 1))
      : Object.entries(value).map(([name, one]) => `${name}: ${allText(one, depth + 1)}`)
  ).join(', ');
}

/** The value of one entry of `data`, which can be the value itself or an object with it. */
export const valueOf = (entry: unknown): unknown => (isPart(entry) ? entry['value'] : entry);
export const nameOf = (entry: unknown): string => (isPart(entry) ? textOf(entry['name']) : '');
