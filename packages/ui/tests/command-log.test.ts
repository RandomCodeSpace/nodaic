import { describe, expect, test } from 'vitest';
import {
  cutOutput,
  lastEntries,
  logPlanner,
  partsOf,
  sliceSize,
  textOf,
  type CommandEntry,
} from '../src/components/command-log-plan.ts';

const linesOf = (count: number): string[] => Array.from({ length: count }, (_, at) => `line ${String(at)}`);
const back = (output: string | readonly string[]): string =>
  cutOutput(output)
    .map((slice) => textOf(output, slice))
    .join('\n');

const entries = (count: number): CommandEntry[] => [
  { id: 'a', command: 'one', output: linesOf(120).join('\n') },
  { id: 'b', command: 'two', output: linesOf(count).join('\n'), state: 'running' },
];

describe('an output', () => {
  test.each([0, 1, sliceSize - 1, sliceSize, sliceSize + 1, 3 * sliceSize, 171])(
    'of %i lines loses nothing in its slices',
    (count) => {
      const lines = linesOf(count);
      const text = lines.join('\n');
      expect(back(lines)).toBe(text);
      expect(back(text)).toBe(text);
      // The end of the last line is no line.
      if (count > 0) expect(back(`${text}\n`)).toBe(text);
      expect(cutOutput(text).reduce((sum, slice) => sum + slice.lines, 0)).toBe(count);
      expect(cutOutput(lines).reduce((sum, slice) => sum + slice.lines, 0)).toBe(count);
    },
  );

  test('keeps its empty lines, also at a cut and at its end', () => {
    expect(back('\n')).toBe('');
    expect(cutOutput('\n')).toHaveLength(1);
    expect(back('a\n\n\nb\n\n')).toBe('a\n\n\nb\n');
    const full = `${linesOf(sliceSize).join('\n')}\n\n`;
    expect(cutOutput(full).map(({ lines }) => lines)).toEqual([sliceSize, 1]);
  });

  test.each([
    ['a text', (count: number) => linesOf(count).join('\n')],
    ['a text with the end of its last line', (count: number) => `${linesOf(count).join('\n')}\n`],
    ['a list of lines', linesOf],
  ])('as %s grows only in its last slice', (_, make) => {
    let last = { output: make(1), slices: cutOutput(make(1)) };
    for (let count = 2; count < 130; count += 1) {
      const output = make(count);
      const slices = cutOutput(output, last);
      expect(slices).toEqual(cutOutput(output));
      expect(slices.slice(0, last.slices.length - 1).every((slice, at) => slice === last.slices[at])).toBe(
        true,
      );
      last = { output, slices };
    }
  });

  test('that is a different one is cut again', () => {
    const last = { output: 'a\nb', slices: cutOutput('a\nb') };
    expect(cutOutput('x\nb\nc', last)).toEqual(cutOutput('x\nb\nc'));
    expect(cutOutput(['a', 'b'], last)).toEqual(cutOutput(['a', 'b']));
  });
});

describe('the list', () => {
  test('has a head and slices for each command, and a foot for the last one', () => {
    const { pieces } = logPlanner()(entries(60));
    expect(pieces.map(({ kind, id }) => `${id} ${kind}`)).toEqual([
      'a head',
      'a lines',
      'a lines',
      'a lines',
      'b head',
      'b lines',
      'b lines',
      'b foot',
    ]);
    expect(new Set(pieces.map(({ key }) => key)).size).toBe(pieces.length);
    expect(partsOf(pieces, 2, 8)).toEqual([
      { id: 'a', hasHead: false, hasFoot: false, from: 1, to: 3 },
      { id: 'b', hasHead: true, hasFoot: true, from: 0, to: 2 },
    ]);
  });

  test('stays the same object while the last slice grows, and knows the new text', () => {
    const plan = logPlanner();
    const first = plan(entries(51));
    const second = plan(entries(52));
    expect(second.pieces).toBe(first.pieces);
    expect(second.entries.get('b')?.slices.at(-1)?.lines).toBe(2);
    expect(plan(entries(101)).pieces).not.toBe(first.pieces);
  });

  test('is a new one if a command comes, goes, or takes a different place', () => {
    const plan = logPlanner();
    const [one, two] = entries(3);
    if (!one || !two) throw new Error('No commands');
    const first = plan([one, two]).pieces;
    const more = plan([one, two, { id: 'c', command: 'three' }]).pieces;
    expect(more.filter(({ kind }) => kind === 'foot').map(({ id }) => id)).toEqual(['c']);
    expect(more).not.toBe(first);
    expect(plan([two]).pieces.every(({ id }) => id === 'b')).toBe(true);
    expect(plan([two, one]).pieces[0]?.id).toBe('b');
  });

  test('starts with the last commands that fill a view', () => {
    const many = Array.from({ length: 50 }, (_, at) => ({
      id: String(at),
      command: 'run',
      output: linesOf(1000),
    }));
    expect(lastEntries(many)).toHaveLength(1);
    expect(lastEntries(many.map((entry) => ({ ...entry, output: 'x'.repeat(30_000) })))).toHaveLength(2);
    const few = many.map(({ id, command }) => ({ id, command }));
    expect(lastEntries(few)).toBe(few);
  });
});
