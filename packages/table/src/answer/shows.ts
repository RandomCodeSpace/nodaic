import { isEmpty, isNumeric, levelOf, readColumn } from '../values.ts';

/** A larger table has no marks: a bar beside 500 others says nothing. */
const mostRows = 500;
const mostColumns = 12;
/** A small table has one comparison to read. */
const fewRows = 12;
const fewColumns = 4;

/** These heads name a label, and not an amount. */
const label =
  /(?:^|[^a-z])(?:ids?|uuid|code|zip|postal|port|pid|line|year|version|date|timestamp|serial|sku|ticket|rank|index|run)(?:$|[^a-z])|#/i;
/** Only here, "High" says that something is bad. A high speed is good. */
const severity = /^\s*(?:severity|status|result)\s*$/i;
const measure =
  /\b(?:duration|latency|elapsed|milliseconds?|seconds?|minutes?|hours?|ms|[KMGT]i?B|bytes?)\b/i;

/** Amounts that a person compares. In doubt, they are only numbers. */
function areAmounts(name: string, cells: readonly string[], locale: string): boolean {
  if (label.test(name.replaceAll(/([a-z])([A-Z])/g, '$1 $2'))) return false;
  // "002" is a name.
  if (cells.some((cell) => /^0\d/.test(cell.trim()))) return false;
  const { kind, read } = readColumn(cells, locale);
  if (!isNumeric(kind)) return false;
  const values = cells.map((cell) => Number(read(cell)));
  if (!values.every((value) => value >= 0) || !values.some((value) => value > 0)) return false;
  if (kind !== 'number') return true;
  const areWhole = values.every(Number.isInteger);
  if (areWhole && values.every((value) => value >= 1900 && value <= 2100)) return false;
  if (areWhole && cells.every((cell) => /^(?:19|20)\d{2}(?:0[1-9]|1[0-2])\d{2}$/.test(cell.trim())))
    return false;
  if (measure.test(name)) return true;
  const areSmall = areWhole && values.every((value) => value < 100);
  return values.length >= 4 && !areSmall && !values.every((value, at) => value === at + 1);
}

/**
 * What each column of a table of texts can show more than its text, for the `show` of its head: a `state`, if all cells are
 * a word such as "passed", or a level such as "High" below "Severity", or a `bar`, if all cells are amounts that a person compares.
 */
export function showsOf(
  heads: readonly string[],
  rows: readonly (readonly string[])[],
  locale = 'en',
): readonly ('state' | 'bar' | undefined)[] {
  if (rows.length > mostRows || heads.length > mostColumns) return heads.map(() => undefined);
  let bars = 0;
  return heads.map((name, at) => {
    const cells = rows.map((row) => row[at] ?? '').filter((cell) => !isEmpty(cell));
    if (cells.length < 2) return undefined;
    if (readColumn(cells, locale).kind === 'state') return 'state';
    if (severity.test(name) && cells.every((cell) => levelOf(cell) !== undefined)) return 'state';
    if (at === 0 || !areAmounts(name, cells, locale)) return undefined;
    bars += 1;
    return bars > 1 && rows.length <= fewRows && heads.length <= fewColumns ? undefined : 'bar';
  });
}
