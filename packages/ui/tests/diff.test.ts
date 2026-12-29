import { describe, expect, test } from 'vitest';
import { changedParts, cutLines, sliceSize } from '../src/components/diff-lines.ts';
import { parseDiff, type DiffHunk, type DiffLine } from '../src/index.ts';

const head = 'diff --git a/a.ts b/a.ts\n--- a/a.ts\n+++ b/a.ts\n';

const many = (part: string): string => part.repeat(200_000);

describe('parseDiff', () => {
  // The slowest of these had the time of the square of the length: some minutes.
  test('reads a large text that somebody made to be slow, and never throws', { timeout: 5000 }, () => {
    const end = '\u2028';
    const start = 'diff --git a/a b/a\n';
    const texts = [
      `${start}--- a/${many('\t')}${end}\n+++ b/${many('\t')}${end}\n`,
      `${start}@@ -1 +1 @@ ${many(' ')}${end}\n-a\n+b\n`,
      `${start}@@ -${many('1')} +1 @@\n`,
      `${start}Binary files ${many(' differ')}${end}\n`,
      `${start}rename from "${many('\\303')}"\nrename to "${many('a')}"\n`,
      `diff --git "a/${many('\\')}" "b/${many('"')}"\n`,
      `diff --git ${many('" ')}\n`,
      many('@@ '),
      many('--- \n+++ \n'),
    ];
    for (const text of texts) expect(() => parseDiff(text), text.slice(0, 60)).not.toThrow();
  });

  test('a separator of lines in a title or a path does not hide the part', () => {
    const { files, fault } = parseDiff(
      'diff --git a/a b/a\n--- a/a\u2028b\n+++ b/a\u2028b\n@@ -1 +1 @@ one\u2028two\n-a\u2028b\n+b\n',
    );
    expect(fault).toBeUndefined();
    expect(files[0]?.path).toBe('a\u2028b');
    expect(files[0]?.hunks?.[0]?.title).toBe('one\u2028two');
  });

  test('reads the numbers, the kinds and the title', () => {
    const text = `${head}@@ -3,3 +3,4 @@ function a()\n one\n-two\n+2\n+2b\n three\n`;
    expect(parseDiff(text)).toEqual({
      files: [
        {
          path: 'a.ts',
          status: 'changed',
          state: 'ready',
          added: 2,
          removed: 1,
          hunks: [
            {
              oldStart: 3,
              newStart: 3,
              title: 'function a()',
              lines: [
                { kind: 'context', text: 'one' },
                { kind: 'removed', text: 'two' },
                { kind: 'added', text: '2' },
                { kind: 'added', text: '2b' },
                { kind: 'context', text: 'three' },
              ],
            },
          ],
        },
      ],
    });
  });

  test('knows a new file, a removed one, and the end without a new line', () => {
    const { files } = parseDiff(
      'diff --git a/n b/n\nnew file mode 100644\n--- /dev/null\n+++ b/n\n@@ -0,0 +1 @@\n+a\n\\ No newline at end of file\n' +
        'diff --git a/o b/o\ndeleted file mode 100644\n--- a/o\n+++ /dev/null\n@@ -1 +0,0 @@\n-a\n\\ No newline at end of file\n',
    );
    expect(files.map(({ path, status }) => [path, status])).toEqual([
      ['n', 'added'],
      ['o', 'removed'],
    ]);
    expect(files[0]?.hunks?.[0]).toEqual({
      oldStart: 1,
      newStart: 1,
      lines: [{ kind: 'added', text: 'a' }, { kind: 'no-newline' }],
    });
  });

  test('knows a file that only has a new name, a binary file and an empty one', () => {
    const { files, fault } = parseDiff(
      'diff --git a/old name.ts b/new name.ts\nsimilarity index 100%\nrename from old name.ts\nrename to new name.ts\n' +
        'diff --git a/x.png b/x.png\nindex 1..2 100644\nBinary files a/x.png and b/x.png differ\n' +
        'diff --git a/y.png b/y.png\nGIT binary patch\nliteral 3\nKcmZQzU\n\n' +
        'diff --git a/a b/c b/a b/c\nnew file mode 100644\nindex 0..e\n',
    );
    expect(fault).toBeUndefined();
    expect(files.map(({ path, oldPath, status, state }) => [path, oldPath, status, state])).toEqual([
      ['new name.ts', 'old name.ts', 'renamed', 'unchanged'],
      ['x.png', undefined, 'changed', 'binary'],
      ['y.png', undefined, 'changed', 'binary'],
      ['a b/c', undefined, 'added', 'unchanged'],
    ]);
  });

  test('reads special letters in a path, lines from Windows and a diff without git', () => {
    expect(parseDiff('diff --git "a/\\303\\251 \\"1\\".ts" "b/\\303\\251 \\"1\\".ts"\n').files[0]?.path).toBe(
      'é "1".ts',
    );
    const { files } = parseDiff(
      '--- a.txt\t2026-01-01\r\n+++ a.txt\t2026-01-02\r\n@@ -1 +1 @@\r\n-a\r\n+b\r\n',
    );
    expect(files[0]?.path).toBe('a.txt');
    expect(files[0]?.hunks?.[0]?.lines).toEqual([
      { kind: 'removed', text: 'a' },
      { kind: 'added', text: 'b' },
    ]);
  });

  test('does not take a line of the file for a head', () => {
    const { files } = parseDiff(`${head}@@ -1,2 +1,2 @@\n--- a\n-diff --git a/b b/b\n+++ b\n+@@ -1 +1 @@\n`);
    expect(files).toHaveLength(1);
    expect(files[0]?.hunks?.[0]?.lines.map(({ text }) => text)).toEqual([
      '-- a',
      'diff --git a/b b/b',
      '++ b',
      '@@ -1 +1 @@',
    ]);
  });

  test.each<[string, unknown, object]>([
    ['nothing', '', { files: [] }],
    ['a different text', 'Hello\nyou', { files: [], fault: { reason: 'no-diff', line: 1 } }],
    ['no text', null, { files: [], fault: { reason: 'no-diff', line: 1 } }],
  ])('gives a clear result for %s', (_, text, result) => {
    // @ts-expect-error -- an application in JavaScript can give each value
    expect(parseDiff(text)).toEqual(result);
  });

  test('keeps what comes before a fault', () => {
    const cut = parseDiff(`${head}@@ -1,3 +1,3 @@\n one\n-tw`);
    expect(cut.fault).toEqual({ reason: 'incomplete', line: 6 });
    expect(cut.files[0]?.hunks?.[0]?.lines).toHaveLength(2);
    const wrong = parseDiff(`${head}@@ -1,3 +1,3 @@\n one\n?two\n`);
    expect(wrong.fault).toEqual({ reason: 'wrong-line', line: 6 });
    expect(wrong.files[0]?.path).toBe('a.ts');
  });

  test('each cut and each wrong sign gives a result', () => {
    const text = `${head}@@ -1,2 +1,2 @@ x\n one\n-two\n+2\n\\ No newline at end of file\n`;
    for (let at = 0; at < text.length; at++) {
      expect(() => parseDiff(text.slice(0, at))).not.toThrow();
      expect(() => parseDiff(`${text.slice(0, at)}"\\@${text.slice(at + 1)}`)).not.toThrow();
    }
  });
});

const marked = (text: string, other: string): string =>
  changedParts(text, other)
    .map(([part, changed]) => (changed ? `[${part}]` : part))
    .join('');

describe('changedParts', () => {
  test.each([
    ['const a = 1;', 'const a = 2;', 'const a = [1];'],
    ['store.remove(id)', 'store.delete(id)', 'store.[remove](id)'],
    ['a b c d', 'a d', 'a [b c ]d'],
    ['größe = 1', 'größer = 1', '[größe] = 1'],
    ['a d', 'a b c d', 'a d'],
    ['same', 'same', 'same'],
    ['one two', 'three', 'one two'],
    ['', 'new', ''],
  ])('%s and %s', (text, other, result) => {
    expect(marked(text, other)).toBe(result);
  });
});

const lines = (count: number, kind: 'context' | 'added' | 'removed', text = 'word one'): DiffLine[] =>
  Array.from({ length: count }, () => ({ kind, text }));
const hunk = (...all: DiffLine[]): DiffHunk => ({ oldStart: 1, newStart: 1, lines: all });
const compared = (one: DiffHunk): number =>
  cutLines([one], Infinity, undefined)
    .slices.flat()
    .filter(({ other }) => other !== undefined).length;

const two = (last: string): DiffHunk[] => [
  { oldStart: 5, newStart: 5, lines: lines(60, 'context') },
  { oldStart: 100, newStart: 100, lines: [{ kind: 'added', text: last }] },
];

describe('cutLines', () => {
  test('compares only short lines, short runs and hunks of a normal size', () => {
    expect(compared(hunk(...lines(2, 'removed'), ...lines(3, 'added')))).toBe(4);
    expect(compared(hunk(...lines(1, 'removed'), { kind: 'no-newline' }, ...lines(1, 'added')))).toBe(2);
    expect(compared(hunk(...lines(1, 'removed'), ...lines(1, 'context'), ...lines(1, 'added')))).toBe(0);
    expect(compared(hunk(...lines(40, 'removed'), ...lines(40, 'added')))).toBe(80);
    expect(compared(hunk(...lines(41, 'removed'), ...lines(1, 'added')))).toBe(0);
    expect(compared(hunk(...lines(1, 'removed'), ...lines(1, 'added', 'a'.repeat(401))))).toBe(0);
    expect(compared(hunk(...lines(1999, 'context'), ...lines(1, 'removed'), ...lines(1, 'added')))).toBe(0);
  });

  test('keeps an equal slice, and counts the unchanged lines before a hunk', () => {
    const before = cutLines(two('a'), Infinity, undefined);
    const after = cutLines(two('b'), Infinity, before);
    expect(before.slices.map(({ length }) => length)).toEqual([sliceSize, 13]);
    expect(after.slices[0]).toBe(before.slices[0]);
    expect(after.slices[1]).not.toBe(before.slices[1]);
    const bars = after.slices.flat().filter(({ kind }) => kind === 'bar');
    expect(bars.map((bar) => bar.before)).toEqual([4, 35]);
    expect(after.find({ side: 'new', line: 100 })).toEqual([1, 12]);
    expect(after.find({ side: 'new', line: 70 })).toBeUndefined();
  });

  test('shows only the first lines, and says how many there are', () => {
    const cut = cutLines([hunk(...lines(300, 'context')), hunk(...lines(300, 'context'))], 400, undefined);
    expect([cut.total, cut.complete]).toEqual([600, false]);
    expect(cut.slices.flat().filter(({ kind }) => kind !== 'bar')).toHaveLength(400);
  });
});

test('a patch that is made to be slow is read fast', () => {
  const tabs = '\t'.repeat(200_000);
  const patch = `--- a/one.ts${tabs}\u2028\n+++ b/one.ts${tabs}\u2028\n@@ -1 +1 @@\n-a\n+b\n`;
  const start = performance.now();
  const { files } = parseDiff(patch);
  // With the time of the square of the length, this takes many seconds.
  expect(performance.now() - start).toBeLessThan(500);
  expect(files[0]?.path).toBe('one.ts');
});
