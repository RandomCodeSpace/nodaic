import { expect, test } from 'vitest';
import { toCsv, type CellValue, type DataColumn } from '../src/index.ts';

const column: DataColumn<CellValue> = {
  key: 'v',
  header: 'Value',
  cell: String,
  value: (value) => value,
};

function line(value: CellValue): string | undefined {
  return toCsv([column], [value]).split('\r\n')[1];
}

test.each([
  '=1+1',
  '+1',
  '-1',
  '@SUM(A1)',
  '\t=1',
  '  =1+1',
  '\u200B=1',
  '＝1+1',
  '=HYPERLINK("http://x","y")',
])('the text %j cannot run as a formula', (text) => {
  expect(line(text)).toBe(`"'${text.replaceAll('"', '""')}"`);
});

test('a text that is not a formula stays as it is', () => {
  expect(line('a-b=c')).toBe('"a-b=c"');
  expect(line('say "hi", now')).toBe('"say ""hi"", now"');
});

test('a number stays a number, and no value is an empty field', () => {
  expect(line(-5)).toBe('-5');
  expect(line(true)).toBe('true');
  expect(line(null)).toBe('');
  expect(line(undefined)).toBe('');
});

test('the head uses the names, and a column without a value is not in the file', () => {
  const text = toCsv<CellValue>(
    [
      { ...column, header: 1, name: '=Name' },
      { key: 'x', header: 'X', cell: String },
    ],
    [],
  );
  expect(text).toBe(`"'=Name"`);
});
