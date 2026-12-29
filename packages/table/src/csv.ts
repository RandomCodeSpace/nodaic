import { nameOf, type CellValue, type DataColumn } from './types.ts';

/**
 * Makes a CSV text (RFC 4180) from the columns that have a `value`. A spreadsheet runs a cell that
 * starts as a formula, so such a text gets an apostrophe before it. A real number stays a number.
 */
export function toCsv<Row>(
  columns: readonly Pick<DataColumn<Row>, 'key' | 'header' | 'name' | 'value' | 'cell'>[],
  rows: readonly Row[],
): string {
  const used = columns.filter((column) => column.value);
  const lines = [used.map(nameOf), ...rows.map((row) => used.map((column) => column.value?.(row)))];
  return lines.map((cells) => cells.map(field).join(',')).join('\r\n');
}

function field(value: CellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value !== 'string') return String(value);
  // Some programs ignore white space and control characters at the start, and read the wide forms of
  // the signs as signs.
  // oxlint-disable-next-line no-control-regex -- a control character can hide the sign
  const text = /^[\s\u0000-\u001F\u200B\uFEFF]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]|^[\t\r\n]/.test(value)
    ? `'${value}`
    : value;
  return `"${text.replaceAll('"', '""')}"`;
}

/** Gives the text to the user as a file. */
export function saveCsv(text: string, name: string): void {
  // Excel reads a file as UTF-8 only with this mark at the start.
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Safari reads the address after the press.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10_000);
}
