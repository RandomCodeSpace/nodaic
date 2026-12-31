import { expect, test } from 'vitest';
import { awayFor, isWhole, joinPath, partsOf } from '../src/components/path-parts.ts';

const shown = (path: string): string[] => partsOf(path).map((part) => `${part.name} ${part.path}`);

test('a path has its parts, and each part has the path up to it', () => {
  expect(shown('/home/ada/')).toEqual(['/ /', 'home /home', 'ada /home/ada']);
  expect(shown('/')).toEqual(['/ /']);
  expect(shown('~/notes')).toEqual(['~ ~', 'notes ~/notes']);
  expect(shown('C:\\work\\a')).toEqual(['C: C:\\', 'work C:\\work', 'a C:\\work\\a']);
  expect(shown('')).toEqual([]);
});

test('a name goes behind the path, and a complete path stands alone', () => {
  expect([joinPath('/', 'a'), joinPath('/a', 'b'), joinPath('C:\\', 'b'), joinPath('', 'b')]).toEqual([
    '/a',
    '/a/b',
    'C:\\b',
    'b',
  ]);
  expect(['/a', '~/a', 'C:/a', 'D:\\'].every(isWhole)).toBe(true);
  expect(['a', 'a/b', 'C:', ''].some(isWhole)).toBe(false);
});

test('the parts at the start go away first, and the last one never', () => {
  expect(awayFor([10, 50, 50, 50], 160, 30)).toBe(0);
  expect(awayFor([10, 50, 50, 50], 159, 30)).toBe(2);
  expect(awayFor([10, 50, 50, 50], 20, 30)).toBe(3);
});
