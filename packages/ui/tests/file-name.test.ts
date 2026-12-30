import { describe, expect, test } from 'vitest';
import { cutName } from '../src/components/file-name.tsx';

describe('a name that is cut in the middle', () => {
  test.each([
    ['src/a.ts', 'src/', 'a.ts', ''],
    ['src/components/invoice-table.test.tsx', 'src/components/', 'invoice-ta', 'ble.test.tsx'],
    ['C:\\work\\a-very-long-name.md', 'C:\\work\\', 'a-very-long', '-name.md'],
  ])('%s', (path, folder, start, end) => {
    expect(cutName(path)).toEqual({ folder, start, end });
  });

  test.each(['👨‍👩‍👧', '🇩🇪🇫🇷', 'é́é́é́', '👍🏽👍🏽'])('never cuts a letter: %s', (letters) => {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    for (let before = 0; before < 14; before += 1) {
      const name = `a-very-long-file-name-${'x'.repeat(before)}${letters}${letters}.md`;
      const { start, end } = cutName(name);
      expect(start + end).toBe(name);
      const edges = new Set([...segmenter.segment(name)].map(({ index }) => index));
      expect(edges.has(start.length) || end === '').toBe(true);
    }
  });

  test.each(['דוח-ארוך-מאוד-של-השנה-האחרונה.md', 'تقرير-طويل-جدا-عن-السنة-الماضية.md'])(
    'a name from right to left stays in one piece: %s',
    (name) => {
      expect(cutName(`docs/${name}`)).toEqual({ folder: 'docs/', start: name, end: '' });
    },
  );
});
