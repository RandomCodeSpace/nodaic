import { expect, test } from 'vitest';
import { awayFor, isWhole, joinPath, partsOf, pathTo } from '../src/components/path-parts.ts';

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

const from = (name: string): string => pathTo('/home/ada', name);

test('two points are the folder above, and never go out of the root', () => {
  expect(['a', 'a/b/', './a', '../../x', '..', '../../../../x', '...'].map(from)).toEqual([
    '/home/ada/a',
    '/home/ada/a/b',
    '/home/ada/a',
    '/x',
    '/home',
    '/x',
    '/home/ada/...',
  ]);
  expect(pathTo('C:\\work', '..\\a')).toBe('C:\\a');
  expect(pathTo('', 'a')).toBe('a');
});

test('the parts at the start go away first, and the last one never', () => {
  expect(awayFor([10, 50, 50, 50], 160, 30)).toBe(0);
  expect(awayFor([10, 50, 50, 50], 159, 30)).toBe(2);
  expect(awayFor([10, 50, 50, 50], 20, 30)).toBe(3);
});
