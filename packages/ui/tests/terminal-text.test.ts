import { describe, expect, test } from 'vitest';
import { textOf, wholeLog } from '../src/components/command-log-plan.ts';
import { terminalText } from '../src/components/terminal-text.ts';
import { timeOf } from './time.ts';

const esc = '\u001B';

describe('the text of a terminal', () => {
  test.each([
    ['colors', `${esc}[1m${esc}[38;5;196mred${esc}[0m and ${esc}[31;1mbold${esc}[m`, 'red and bold'],
    // `grep` writes this around each hit, and the line stays.
    ['a wipe after the cursor', `one ${esc}[01;31m${esc}[Ktwo${esc}[m${esc}[K three`, 'one two three'],
    ['a link', `see ${esc}]8;;https://example.com${esc}\\the page${esc}]8;;${esc}\\ now`, 'see the page now'],
    ['a title', `${esc}]0;build\u0007done`, 'done'],
    ['short codes', `${esc}(B${esc}7a${esc}8${esc}=b`, 'ab'],
    ['a cursor', `${esc}[?25lhidden${esc}[?25h`, 'hidden'],
    ['a code whose end did not come yet', `text${esc}[38;5`, 'text'],
    ['a link whose end did not come yet', `text${esc}]8;;https://exam`, 'text'],
    ['the end of a line on Windows', 'one\r\ntwo\r\n', 'one\ntwo\n'],
    ['a bar that grows', '10 %\r55 %\r100 %\nend', '100 %\nend'],
    ['a bar at its start', '10 %\r55 %\r', '55 %'],
    ['a line that is wiped', `10 %${esc}[2K\rDone\n${esc}[2K${esc}[1Gnext`, 'Done\nnext'],
    ['a line that is empty in the end', `10 %\r${esc}[K\nnext`, '\nnext'],
    ['a line that is written over', `Loading 10 %\r${esc}[KDone`, 'Done'],
    ['a bold word of a page of `man`', 'N\bNA\bAM\bME\bE and _\bf_\bi', 'NAME and fi'],
    ['a sign that turns', '|\b/\b-', '-'],
    ['a sign that still turns', 'Build |\b/\b', 'Build /'],
    ['a number that is written over', '50 %\b\b\b\b60 %\b \b', '60  '],
    ['more backspaces than letters', 'one\nab\b\b\b\bc', 'one\nc'],
    ['a letter of two parts', '\u{1F600}\bdone', 'done'],
    ['a color between the letters', `N\b${esc}[1mN${esc}[0m`, 'N'],
    ['a bell', 'done\u0007\u0007\nnext', 'done\nnext'],
  ])('has no codes: %s', (_, output, text) => {
    expect(terminalText(output)).toBe(text);
  });

  test('is the same without codes', () => {
    const output = '  a [31m b\n\n\tc [2K \n';
    expect(terminalText(output)).toBe(output);
  });

  test('is in the log and in its copy', () => {
    const lines = [`${esc}[32mgreen${esc}[0m`, '1\r2'];
    expect(textOf(lines, { from: 0, to: 2, lines: 2, letters: 20 })).toBe('green\n2');
    expect(wholeLog([{ id: 'a', command: 'run', output: lines.join('\n') }])).toBe('run\ngreen\n2');
  });

  test('is fast for a long line and for many lines', () => {
    const time = timeOf(() => {
      terminalText('5 %\r'.repeat(200_000));
      terminalText(`${esc}[31mline${esc}[0m\n`.repeat(100_000));
      terminalText(`${esc}[`.repeat(200_000));
      terminalText('|\b/\b-\b'.repeat(100_000));
      terminalText(`${'\b'.repeat(200_000)}a`);
    });
    expect(time).toBeLessThan(2000);
  });
});
