import { describe, expect, test } from 'vitest';
import {
  cellsOf,
  changesOf,
  cutMarks,
  evenHeights,
  goneOf,
  linesOf,
  ownHeights,
  placeOf,
  rangeOf,
  readHtml,
  rowsOf,
  textOf,
  textParts,
} from '../src/components/code-lines.ts';

test('a text becomes lines, also from Windows, and what is no text is an empty file', () => {
  expect(linesOf('a\n\nb\n')).toEqual(['a', '', 'b']);
  expect(linesOf('')).toEqual([]);
  expect(linesOf('\n')).toEqual(['']);
  expect(linesOf(JSON.parse('7'))).toEqual([]);
  expect(textOf(linesOf('a\r\nb\r\n'), 1)).toBe('a');
});

test('a range has the order of the lines and stays in the file', () => {
  expect(rangeOf(3, 10)).toEqual([3, 3]);
  expect(rangeOf([8, 3], 10)).toEqual([3, 8]);
  expect(rangeOf([8, 300], 10)).toEqual([8, 10]);
  for (const wrong of [11, 0, -4, Number.NaN, null, undefined]) expect(rangeOf(wrong, 10)).toBeUndefined();
  expect([...(changesOf(6, [[1, 2], 5], [4]) ?? [])]).toEqual([0, 1, 1, 0, 2, 1, 0]);
  expect(changesOf(6, [], undefined)).toBeUndefined();
});

test('a line knows its width, and a long one goes into the page in parts', () => {
  expect(cellsOf('ab\tc')).toBe(5);
  expect(cellsOf('\t\tx')).toBe(9);
  expect(cellsOf('漢字')).toBe(4);
  expect([rowsOf(10, 20, 4), rowsOf(24, 20, 4), rowsOf(25, 20, 4), rowsOf(0, 20, 4)]).toEqual([1, 1, 2, 1]);
  const long = '😀'.repeat(4000);
  const parts = textParts(long);
  expect(parts).not.toBe(long);
  const list = typeof parts === 'string' ? [] : parts;
  expect(list.join('')).toBe(long);
  expect(list.every((part) => part.startsWith('😀'))).toBe(true);
});

describe('heights', () => {
  test('are found in both directions, also after a change', () => {
    const count = 1000;
    const plain = Array.from({ length: count }, (_, at) => 10 + (at % 7));
    const heights = ownHeights(count, (line) => plain[line - 1] ?? 0);
    const check = (): void => {
      let top = 0;
      for (const [at, height] of plain.entries()) {
        expect(heights.top(at + 1)).toBe(top);
        expect(heights.at(top)).toBe(at + 1);
        expect(heights.at(top + height - 0.5)).toBe(at + 1);
        top += height;
      }
      expect(heights.total()).toBe(top);
    };
    check();
    for (const line of [1, 2, 500, 512, 999, 1000]) {
      plain[line - 1] = line + 100;
      expect(heights.set(line, line + 100)).toBe(true);
      expect(heights.set(line, line + 100)).toBe(false);
    }
    check();
    expect([heights.at(-5), heights.at(1e9)]).toEqual([1, count]);
  });

  test('of equal lines need no list', () => {
    const heights = evenHeights(50_000, 21.25);
    expect(heights.top(50_001)).toBe(heights.total());
    expect(heights.at(heights.top(35_000))).toBe(35_000);
    expect([heights.at(-1), heights.at(1e9)]).toEqual([1, 50_000]);
  });
});

describe('the HTML of a line', () => {
  test('gives the kinds of a highlighter', () => {
    expect(
      readHtml(
        '<span class="hljs-keyword">if</span> (a &lt; <span class="token number">1</span>)',
        'if (a < 1)',
      ),
    ).toEqual([
      { text: 'if', kind: 'keyword' },
      { text: ' (a < ' },
      { text: '1', kind: 'number' },
      { text: ')' },
    ]);
    // A part inside of a part, and signs as numbers
    expect(
      readHtml(
        '<span class="hljs-string">&quot;a<span class="hljs-subst">&#x24;b</span>&#39;</span>',
        '"a$b\'',
      ),
    ).toEqual([{ text: '"a$b\'', kind: 'string' }]);
    expect(readHtml('<span style="color:#f00">a</span>', 'a')).toEqual([{ text: 'a' }]);
    expect(readHtml('', '')).toEqual([]);
  });

  test('that has something else, or a different text, gives nothing', () => {
    for (const html of [
      '<img src=x onerror=alert(1)>',
      '<span onclick="alert(1)">a</span>',
      '<span class="a" onclick="b">a</span>',
      '<script>a</script>',
      '<a href="javascript:alert(1)">a</a>',
      '<span>a',
      'a</span>',
      '<span class="a',
      'a &unknown; b',
      '&#x110000;',
      '<!-- a -->a',
      'b',
    ])
      expect(readHtml(html, 'a'), html).toBeUndefined();
    // These names are in each object of JavaScript.
    expect(readHtml('<span class="constructor toString __proto__">a</span>', 'a')).toEqual([{ text: 'a' }]);
  });

  test('is read in a time that grows only with its length', { timeout: 5000 }, () => {
    for (const part of ['<', '&', '<span', '<span>', '</span>', '<span class="', '&#', '<span class="a">a'])
      expect(readHtml(part.repeat(100_000), 'a')).toBeUndefined();
  });
});

test('lines that are gone have a place in the file, also some at the same one', () => {
  const places = goneOf(
    [
      { before: 900, lines: ['end'] },
      { before: 3, lines: ['a', 'b'] },
      { before: -2, lines: ['first'] },
      { before: 3, lines: ['c'] },
      { before: 4, lines: [] },
      { before: Number.NaN, lines: ['x'] },
    ],
    10,
  );
  expect([...places]).toEqual([
    [1, ['first']],
    [3, ['a', 'b', 'c']],
    [11, ['end']],
  ]);
  expect([...goneOf([{ before: 5, lines: ['a'] }], 0)]).toEqual([[1, ['a']]]);
  expect(goneOf(undefined, 3).size).toBe(0);
  expect([placeOf(-3, 10), placeOf(4.5, 10), placeOf(900, 10)]).toEqual([1, 4, 11]);
});

test('marks cut the tokens, also over the end of a token', () => {
  const [first, second] = [
    { line: 1, from: 1, to: 5 },
    { line: 1, from: 6, to: 7 },
  ];
  expect(cutMarks([{ text: 'abc', kind: 'keyword' }, { text: 'defgh' }], [first, second], second)).toEqual([
    { text: 'a', kind: 'keyword' },
    { text: 'bc', kind: 'keyword', mark: 'found' },
    { text: 'de', mark: 'found' },
    { text: 'f' },
    { text: 'g', mark: 'current' },
    { text: 'h' },
  ]);
});
