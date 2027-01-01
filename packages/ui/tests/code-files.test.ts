import { describe, expect, test } from 'vitest';
import {
  codePlanner,
  expressionOf,
  findIn,
  findLine,
  foldKey,
  hunkAt,
  linesIn,
  openKey,
  rowsIn,
  runsOf,
  sliceSize,
  withMoreLines,
  type CodeFile,
  type CodePiece,
  type CodePlace,
  type CodeReverted,
  type PlanInput,
  type Slice,
} from '../src/components/code-files-plan.ts';
import type { DiffHunk, DiffLine } from '../src/components/diff-parse.ts';
import { timeOf } from './time.ts';

const context = (from: number, to: number): DiffLine[] =>
  Array.from({ length: to - from + 1 }, (_, at) => ({ kind: 'context', text: `line ${String(from + at)}` }));
const hunk = (oldStart: number, newStart: number, ...lines: DiffLine[]): DiffHunk => ({
  oldStart,
  newStart,
  lines,
});
const nothing: ReadonlySet<string> = new Set();
const input = (files: readonly CodeFile[], more: Partial<PlanInput> = {}): PlanInput => ({
  sections: [{ files }],
  folds: nothing,
  open: nothing,
  goneOpen: false,
  places: [],
  reverted: [],
  written: nothing,
  heads: true,
  sideBySide: false,
  bars: false,
  ...more,
});
const slicesOf = (pieces: readonly CodePiece[]): Slice[] =>
  pieces.filter((piece): piece is Slice => piece.kind === 'lines');
const textsOf = (pieces: readonly CodePiece[]): string[] =>
  slicesOf(pieces).flatMap((slice) => linesIn(slice).map(({ text }) => text));

describe('the pieces', () => {
  test('are a head, a bar for each hunk that has something to say, and slices with the right numbers', () => {
    const lines: DiffLine[] = [
      ...context(10, 12),
      { kind: 'removed', text: 'old' },
      { kind: 'added', text: 'one' },
      { kind: 'added', text: 'two' },
      ...context(14, 40),
    ];
    const files: CodeFile[] = [
      { path: 'a.ts', hunks: [hunk(10, 10, ...lines), hunk(90, 91, { kind: 'added', text: 'x' })] },
      { path: 'b.ts', hunks: [hunk(1, 1, { kind: 'added', text: 'new' })] },
      { path: 'c.png', state: 'binary' },
    ];
    const { pieces, files: plans } = codePlanner()(input(files));
    expect(pieces.map(({ kind }) => kind)).toEqual([
      'head',
      'bar',
      'lines',
      'lines',
      'bar',
      'lines',
      'head',
      'lines',
      'head',
      'note',
    ]);
    const [first, second] = slicesOf(pieces);
    expect(first && linesIn(first)).toHaveLength(sliceSize);
    expect(first && linesIn(first)[4]).toEqual({ kind: 'added', text: 'one', old: 0, new: 13 });
    expect(second && linesIn(second)[0]).toEqual({ kind: 'context', text: 'line 28', old: 28, new: 29 });
    const plan = plans.get('a.ts');
    expect(plan && [plan.added, plan.removed, plan.digits]).toEqual([3, 1, 2]);
    expect(plan && findLine(plan, { side: 'old', line: 13 })).toBe(3);
    expect(plan && findLine(plan, { side: 'new', line: 91 })).toBe(33);
    expect(plan && findLine(plan, { side: 'new', line: 60 })).toBeUndefined();
    // A removed line has no new number, and a remark can say with 0 that it has no line.
    expect(plan && findLine(plan, { side: 'new', line: 0 })).toBeUndefined();
    expect(plan && findLine(plan, { side: 'old', line: 0 })).toBeUndefined();
    expect(plan && runsOf(plan)).toEqual([
      [3, 5],
      [33, 33],
    ]);
  });

  test('of a folded file are only its head, and a file that a person read starts so', () => {
    const plan = codePlanner();
    const file: CodeFile = { path: 'a', code: 'a\nb', viewed: true };
    expect(plan(input([file])).pieces).toHaveLength(1);
    expect(plan(input([file], { folds: new Set(['a\ntrue']) })).pieces).toHaveLength(2);
    // A new answer ends what they opened.
    expect(plan(input([{ ...file, viewed: false }], { folds: new Set(['a\ntrue']) })).pieces).toHaveLength(2);
  });

  test('of a complete file have one number for each line, and the lines that are gone between them', () => {
    const code = 'a\nb\nc\nd\n';
    const gone = [
      { before: 3, lines: ['x', 'y'] },
      { before: 5, lines: ['z'] },
    ];
    const { pieces } = codePlanner()(input([{ path: 'a', code, removedLines: [2], gone }]));
    expect(pieces.map((piece) => (piece.kind === 'gone' ? piece.spot : piece.kind))).toEqual([
      'head',
      'lines',
      3,
      'lines',
      5,
    ]);
    const [first, second] = slicesOf(pieces);
    expect(first && linesIn(first).map(({ kind, new: fresh }) => [kind, fresh])).toEqual([
      ['context', 1],
      ['removed', 2],
    ]);
    expect(second?.short).toBe(true);
    expect(second && linesIn(second)[0]?.new).toBe(3);
  });
});

const long = (...lines: DiffLine[]): CodeFile[] => [{ path: 'a', hunks: [hunk(1, 1, ...lines)] }];

const inGroup = (group?: string) => ({ path: 'a.ts', side: 'new' as const, line: 1, group });

describe('files in groups', () => {
  const one: CodeFile = { path: 'a.ts', code: 'one' };
  const other: CodeFile = { path: 'a.ts', code: 'other\none' };
  const last: CodeFile = { path: 'b.ts', code: 'last' };
  const sections = [
    { id: 'new', files: [one] },
    { id: 'done', title: 'Committed', files: [other, last] },
  ];

  test('have a line only with a title or a content, and the same path is two files', () => {
    const { pieces, files, idOf } = codePlanner()({ ...input([]), sections });
    expect(pieces.map(({ kind }) => kind)).toEqual([
      'head',
      'lines',
      'group',
      'head',
      'lines',
      'head',
      'lines',
    ]);
    expect(new Set(pieces.map(({ key }) => key)).size).toBe(pieces.length);
    const [first, second] = [idOf(inGroup('new')), idOf(inGroup('done'))];
    expect(first).not.toBe(second);
    expect([...files.values()].map(({ file, group }) => [file.path, group])).toEqual([
      ['a.ts', 'new'],
      ['a.ts', 'done'],
      ['b.ts', 'done'],
    ]);
    // Without a group, the first file with this path counts. A wrong group is no file.
    expect(idOf(inGroup())).toBe(first);
    expect(idOf(inGroup('old'))).toBeUndefined();
    expect(findIn(files.values(), /one/giu).map(({ file, at: line }) => [file, line])).toEqual([
      [first, 0],
      [second, 1],
    ]);
  });

  test('fold and have places on their own', () => {
    const plan = codePlanner();
    const { files } = plan({ ...input([]), sections });
    const [first] = files.values();
    const { pieces } = plan({
      ...input([], { places: [{ ...inGroup('done'), id: 'x' }] }),
      sections,
      folds: new Set(first ? [foldKey(first)] : []),
    });
    expect(pieces.map(({ kind }) => kind)).toEqual([
      'head',
      'group',
      'head',
      'lines',
      'place',
      'lines',
      'head',
      'lines',
    ]);
  });

  test('do not count in a view without groups', () => {
    const { idOf } = codePlanner()(input([one]));
    expect(idOf(inGroup('new'))).toBe('a.ts');
  });
});

describe('a file that changes', () => {
  test('keeps the slices with the same lines as the same objects', () => {
    const plan = codePlanner();
    const before = slicesOf(plan(input(long(...context(1, 100)))).pieces);
    expect(slicesOf(plan(input(long(...context(1, 100)))).pieces)).toEqual(before);
    const changed = context(1, 100);
    changed[50] = { kind: 'added', text: 'new' };
    const after = slicesOf(plan(input(long(...changed))).pieces);
    expect(after[0]).toBe(before[0]);
    expect(after[1]).toBe(before[1]);
    expect(after.map(({ key }) => key)).toEqual(before.map(({ key }) => key));
    expect(textsOf(after)).toHaveLength(100);
  });

  test('keeps the names of the slices when lines come above them', () => {
    const plan = codePlanner();
    const before = slicesOf(plan(input(long(...context(1, 100)))).pieces);
    const more = [{ kind: 'added', text: 'first' }, ...context(1, 100)] satisfies DiffLine[];
    const after = slicesOf(plan(input(long(...more))).pieces);
    expect(after.slice(1).map(({ key }) => key)).toEqual(before.map(({ key }) => key));
    expect(after[1]?.new).toBe(2);
    expect(textsOf(after)).toEqual(more.map(({ text }) => text));
  });

  test('gives a file the same names in each visit, also if the files come in a different order', () => {
    const files = ['a.ts', 'b.ts'].map((path) => ({ path, hunks: [hunk(1, 1, ...context(1, 400))] }));
    const plan = codePlanner();
    plan(input([{ path: 'a.ts', state: 'loading' }, ...files.slice(1)]));
    const names = slicesOf(plan(input(files)).pieces).map(({ key }) => key);
    expect(new Set(names).size).toBe(names.length);
    expect(slicesOf(codePlanner()(input(files)).pieces).map(({ key }) => key)).toEqual(names);
  });

  test('draws a word again if the line that it is compared with is in a different slice', () => {
    const plan = codePlanner();
    const removed = Array.from({ length: 20 }, (_, at) => ({
      kind: 'removed' as const,
      text: `one ${String(at)}`,
    }));
    const added = (word: string): DiffLine[] =>
      removed.map((_, at) => ({ kind: 'added', text: `${at === 3 ? word : 'two'} ${String(at)}` }));
    const [before] = slicesOf(plan(input(long(...removed, ...added('two')))).pieces);
    const [after] = slicesOf(plan(input(long(...removed, ...added('three')))).pieces);
    expect(after).not.toBe(before);
    expect(after?.key).toBe(before?.key);
  });

  test('has all its lines after each change, and never two pieces with one name', () => {
    const plan = codePlanner();
    let lines = context(1, 90);
    for (let turn = 0; turn < 200; turn += 1) {
      const at = (turn * 37) % (lines.length + 1);
      const text = turn % 3 === 0 ? '}' : `new ${String(turn)}`;
      lines =
        turn % 4 === 3
          ? [...lines.slice(0, at), ...lines.slice(at + 7)]
          : [...lines.slice(0, at), { kind: 'context', text }, ...lines.slice(at)];
      const { pieces } = plan(input(long(...lines)));
      expect(textsOf(pieces)).toEqual(lines.map((line) => line.text));
      expect(new Set(pieces.map(({ key }) => key)).size).toBe(pieces.length);
      const own = slicesOf(pieces).flatMap((slice) => linesIn(slice).map((line) => line.new));
      expect(own).toEqual(lines.map((_, index) => index + 1));
    }
  });

  test('with 30,000 equal lines is planned fast', () => {
    const plan = codePlanner();
    const equal = Array.from({ length: 30_000 }, (): DiffLine => ({ kind: 'context', text: '' }));
    plan(input(long(...equal)));
    const next = input(long({ kind: 'added', text: 'x' }, ...equal));
    expect(timeOf(() => void plan(next))).toBeLessThan(500);
  });
});

const place = (id: string, line: number) => ({ id, path: 'a', side: 'new' as const, line });

const pairsOf = (pieces: readonly CodePiece[]): (string | undefined)[][] =>
  slicesOf(pieces).flatMap((slice) => {
    const own = linesIn(slice);
    return (rowsIn(slice) ?? []).map((row) =>
      row.map((index, half) => {
        const line = own[index];
        return line && `${String(half === 0 ? line.old : line.new)} ${line.text}`;
      }),
    );
  });

describe('old and new side by side', () => {
  const lines: DiffLine[] = [
    { kind: 'context', text: 'first' },
    { kind: 'removed', text: 'old 1' },
    { kind: 'removed', text: 'old 2' },
    { kind: 'added', text: 'new 1' },
    { kind: 'added', text: 'new 2' },
    { kind: 'added', text: 'new 3' },
    { kind: 'context', text: 'last' },
    { kind: 'removed', text: 'end' },
    { kind: 'no-newline' },
    { kind: 'added', text: 'end' },
  ];
  const files: CodeFile[] = [{ path: 'a.ts', hunks: [hunk(10, 10, ...lines)] }];
  test('a changed line stands beside its new form, with the numbers of its side', () => {
    const { pieces, files: plans } = codePlanner()(input(files, { sideBySide: true }));
    expect(pairsOf(pieces)).toEqual([
      ['10 first', '10 first'],
      ['11 old 1', '11 new 1'],
      ['12 old 2', '12 new 2'],
      [undefined, '13 new 3'],
      ['13 last', '14 last'],
      ['14 end', '15 end'],
      ['0 ', undefined],
    ]);
    const [plan] = plans.values();
    if (!plan) throw new Error('No file');
    expect(findLine(plan, { side: 'old', line: 12 })).toBe(3);
    expect(findLine(plan, { side: 'new', line: 12 })).toBe(4);
    expect(runsOf(plan)).toEqual([
      [1, 5],
      [7, 8],
    ]);
  });

  test('a cut never goes through a row, and a place stands below its row', () => {
    const changes = Array.from({ length: 90 }, (_, at): DiffLine[] => [
      { kind: 'removed', text: `old ${String(at)}` },
      { kind: 'added', text: `new ${String(at)}` },
      ...(at % 7 === 0 ? [{ kind: 'context' as const, text: 'same' }] : []),
    ]).flat();
    const plan = codePlanner();
    const show = (own: DiffLine[], more?: Partial<PlanInput>) =>
      plan(input([{ path: 'a.ts', hunks: [hunk(1, 1, ...own)] }], { sideBySide: true, ...more })).pieces;
    const remark: CodePlace = { id: 'x', path: 'a.ts', side: 'old', line: 30 };
    for (const own of [changes, changes.slice(3), [...context(1, 5), ...changes], changes]) {
      const pieces = show(own, { places: [remark] });
      expect(textsOf(pieces)).toHaveLength(own.length);
      for (const slice of slicesOf(pieces)) expect(slice.source.half?.(slice.from)).not.toBe('pair');
      const at = pieces.findIndex(({ kind }) => kind === 'place');
      const above = pieces[at - 1];
      const last = above?.kind === 'lines' ? pairsOf([above]).at(-1) : [];
      expect(last?.[0]).toMatch(/^30 /);
    }
  });

  test('a complete file has one side', () => {
    const { files: plans } = codePlanner()(input([{ path: 'a.ts', code: 'a' }], { sideBySide: true }));
    expect([...plans.values()].map(({ two }) => two)).toEqual([false]);
  });
});

describe('a place', () => {
  const file: CodeFile = { path: 'a', hunks: [hunk(1, 1, ...context(1, 30))] };

  test('stands below its line, and the other slices stay', () => {
    const plan = codePlanner();
    const before = plan(input([file])).pieces;
    const after = plan(input([file], { places: [place('one', 5), place('two', 30)] })).pieces;
    expect(after.map((piece) => (piece.kind === 'place' ? piece.place.id : piece.kind))).toEqual([
      'head',
      'lines',
      'one',
      'lines',
      'lines',
      'two',
    ]);
    expect(slicesOf(after)[0]?.key).toBe(slicesOf(before)[0]?.key);
    expect(slicesOf(after)[2]).toBe(slicesOf(before)[1]);
    expect(textsOf(after)).toEqual(textsOf(before));
    expect(plan(input([file])).pieces).toEqual(before);
  });

  test('without its line stands at the start of the file, but not while the lines load', () => {
    // Below the head of a folded file are only the ones that somebody writes in.
    const folded = codePlanner()(
      input([file], {
        folds: new Set(['a\nfalse']),
        places: [place('one', 5), place('two', 30)],
        written: new Set(['place\ntwo']),
      }),
    );
    expect(folded.pieces.map((piece) => (piece.kind === 'place' ? piece.place.id : piece.kind))).toEqual([
      'head',
      'two',
    ]);
    const lost = codePlanner()(input([file], { places: [place('one', 99)] })).pieces;
    expect(lost[1]).toMatchObject({ kind: 'place', lost: true });
    const waiting = codePlanner()(input([{ path: 'a', state: 'loading' }], { places: [place('one', 99)] }));
    expect(waiting.pieces[1]).toMatchObject({ kind: 'place', lost: false });
  });
});

test('a search finds each place in all files, without the size of the letters and with signs', () => {
  const { files } = codePlanner()(
    input(
      [
        { path: 'a', code: 'İ Set(x)\nset(x) set(x)' },
        { path: 'b', code: 'reset(x' },
      ],
      { folds: new Set(['b\nfalse']) },
    ),
  );
  const found = findIn(files.values(), expressionOf('set(x') ?? /./gu);
  expect(found.map(({ file, at, from, to }) => [file, at, from, to])).toEqual([
    ['a', 0, 2, 7],
    ['a', 1, 0, 5],
    ['a', 1, 7, 12],
    ['b', 0, 2, 7],
  ]);
  expect(expressionOf('')).toBeUndefined();
});

test('more lines join the hunks that they touch', () => {
  const hunks = [hunk(1, 1, ...context(1, 3)), hunk(10, 11, ...context(11, 12))];
  const texts = (from: number, to: number): string[] => context(from, to).map(({ text }) => text ?? '');
  const above = withMoreLines(hunks, 9, texts(9, 10));
  expect(above.map(({ oldStart, newStart, lines }) => [oldStart, newStart, lines.length])).toEqual([
    [1, 1, 3],
    [8, 9, 4],
  ]);
  const all = withMoreLines(hunks, 4, texts(4, 10));
  expect(all).toHaveLength(1);
  expect(all[0]?.lines.map(({ text }) => text)).toEqual(texts(1, 12));
  expect(withMoreLines(hunks, 6, texts(6, 7))).toBe(hunks);
});

const part = (line: number, id = String(line)) => ({ id, path: 'a.ts', line, added: 1, removed: 0 });

const kindsOf = (pieces: readonly CodePiece[]): string[] => pieces.map(({ kind }) => kind);

describe('a part that was taken back', () => {
  const added: DiffLine = { kind: 'added', text: 'x' };
  const hunks = [hunk(10, 10, added), hunk(50, 51, added), hunk(90, 92, added)];
  test('leaves a line at its place, with the name of the bar that was there', () => {
    const plan = codePlanner();
    const { pieces: before } = plan(input([{ path: 'a.ts', hunks }]));
    const left = hunks.filter(({ oldStart }) => oldStart !== 50);
    const { pieces } = plan(input([{ path: 'a.ts', hunks: left }], { reverted: [part(50)] }));
    expect(kindsOf(pieces)).toEqual(['head', 'bar', 'lines', 'reverted', 'bar', 'lines']);
    expect(pieces[3]?.key).toBe(before[3]?.key);
    expect(before[3]?.kind).toBe('bar');
    expect(new Set(pieces.map(({ key }) => key)).size).toBe(pieces.length);
  });

  test('can be the first one, the last one, all of them, and below a new part at the same line', () => {
    const plan = codePlanner();
    const show = (rest: DiffHunk[], ...lines: number[]) =>
      plan(input([{ path: 'a.ts', hunks: rest }], { reverted: lines.map((line) => part(line)) })).pieces;
    expect(kindsOf(show(hunks.slice(1), 10)).slice(0, 3)).toEqual(['head', 'reverted', 'bar']);
    expect(kindsOf(show(hunks.slice(0, 2), 90)).at(-1)).toBe('reverted');
    // The file has nothing else, and this is no file without a change.
    expect(kindsOf(show([], 90, 10))).toEqual(['head', 'reverted', 'reverted']);
    const both = show(hunks, 50);
    expect(kindsOf(both)).toEqual(['head', 'bar', 'lines', 'reverted', 'bar', 'lines', 'bar', 'lines']);
    expect(new Set(both.map(({ key }) => key)).size).toBe(both.length);
  });
});

const whole = (path: string, after?: string, group?: string) => ({
  id: path,
  path,
  after,
  group,
  added: 2,
  removed: 1,
});
const headsOf = (own: CodeFile[], ...reverted: CodeReverted[]): string => {
  const { pieces, backs } = codePlanner()(input(own, { reverted }));
  return pieces
    .filter(({ kind }) => kind === 'head')
    .map(({ file }) => (backs.has(file) ? file.toUpperCase() : file))
    .join('');
};

describe('a file that was taken back', () => {
  const files: CodeFile[] = ['a', 'b', 'c', 'd'].map((path) => ({ path, code: path }));
  const without = (...paths: string[]): CodeFile[] => files.filter(({ path }) => !paths.includes(path));

  test('has one line at its old place, also if the application does not give the file any more', () => {
    expect(headsOf(files, whole('b'))).toBe('aBcd');
    expect(headsOf(without('a'), whole('a'))).toBe('Abcd');
    expect(headsOf(without('d'), whole('d', 'c'))).toBe('abcD');
    // The order of the presses, and each one names the file that it had before it
    expect(headsOf(without('b', 'c'), whole('b', 'a'), whole('c', 'a'))).toBe('aBCd');
    expect(headsOf(without('b', 'c'), whole('c', 'b'), whole('b', 'a'))).toBe('aBCd');
    expect(headsOf(without('a', 'b'), whole('a'), whole('b'))).toBe('ABcd');
    expect(headsOf([], ...files.map(({ path }) => whole(path)))).toBe('ABCD');
    // Nobody knows its place any more, but it is never lost.
    expect(headsOf(without('b'), whole('b', 'x'))).toBe('acdB');
    const { pieces } = codePlanner()(input(files, { reverted: [whole('b')], heads: false }));
    expect(kindsOf(pieces)).toEqual(['lines', 'head', 'lines', 'lines']);
  });

  test('keeps its place without `after` if the view showed the file', () => {
    const plan = codePlanner();
    const show = (own: CodeFile[], ...reverted: CodeReverted[]): string => {
      const { pieces, backs } = plan(input(own, { reverted }));
      return pieces
        .filter(({ kind }) => kind === 'head')
        .map(({ file }) => (backs.has(file) ? file.toUpperCase() : file))
        .join('');
    };
    expect(show(files)).toBe('abcd');
    expect(show(without('c'), whole('c'))).toBe('abCd');
    expect(show(without('b', 'c'), whole('c'), whole('b'))).toBe('aBCd');
    expect(show(without('a', 'b', 'c'), whole('c'), whole('b'), whole('a'))).toBe('ABCd');
    // The file before it left the list without a line.
    expect(show([], whole('d'), whole('b'))).toBe('BD');
    expect(show(files)).toBe('abcd');
  });

  test('keeps its group without `group` if the view showed the file', () => {
    const plan = codePlanner();
    const show = (own: CodeFile[], ...reverted: CodeReverted[]): string[] =>
      plan({
        ...input([], { reverted }),
        sections: [
          { id: 'one', title: 'One', files: files.slice(0, 2) },
          { id: 'two', title: 'Two', files: own },
        ],
      })
        .pieces.filter(({ kind }) => kind === 'head')
        .map(({ file }) => file);
    show(files.slice(2));
    expect(show(files.slice(3), whole('c'))).toEqual([' one a', ' one b', ' two c', ' two d']);
  });

  test('stays in its group, also without other files', () => {
    const plan = codePlanner()({
      ...input([], { reverted: [whole('a', undefined, 'two'), whole('b', undefined, 'gone')] }),
      sections: [
        { id: 'one', files },
        { id: 'two', title: 'Two', files: [] },
      ],
    });
    expect(plan.pieces.map(({ kind, file }) => [kind, file]).slice(-3)).toEqual([
      ['group', '  two'],
      ['head', ' two a'],
      ['head', ' gone b'],
    ]);
  });
});

/** What stands in the list: a line, a line that is gone, or something else with its name. */
const listOf = (pieces: readonly CodePiece[]): string =>
  pieces
    .flatMap((piece) => {
      if (piece.kind === 'lines') return linesIn(piece).map(({ text }) => text);
      if (piece.kind === 'bar') return [`change ${String(piece.hunk + 1)}`];
      if (piece.kind === 'place') return [`${piece.lost ? 'lost ' : ''}${piece.place.id}`];
      if (piece.kind !== 'gone') return [piece.kind];
      return piece.open
        ? piece.lines
            .slice(piece.from, piece.to)
            .map((text, at) => `-${String(piece.old + piece.from + at)} ${text}`)
        : [`${String(piece.lines.length)} gone`];
    })
    .join(', ');
const remark = (id: string, side: CodePlace['side'], line: number): CodePlace => ({
  id,
  path: 'a',
  side,
  line,
});
/** A complete file with a bar for each change, and with its old lines. */
const look = { heads: false, bars: true, goneOpen: true };
const listFor = (file: CodeFile): string => listOf(codePlanner()(input([file], look)).pieces);

describe('the changes of a complete file', () => {
  /** Old: a, B, C, d, e, F, g, h, I. New: a, x, d, e, g, y, h. */
  const file: CodeFile = {
    path: 'a',
    code: ['a', 'x', 'd', 'e', 'g', 'y', 'h'],
    addedLines: [2, 6],
    gone: [
      { before: 2, lines: ['B', 'C'] },
      { before: 5, lines: ['F'] },
      { before: 8, lines: ['I'] },
    ],
  };

  test('have a bar each, above their old and their new lines', () => {
    const { pieces, files } = codePlanner()(input([file], look));
    expect(listOf(pieces)).toBe(
      'a, change 1, -2 B, -3 C, x, d, e, change 2, -6 F, g, change 3, y, h, change 4, -9 I',
    );
    const plan = files.get('a');
    if (!plan) throw new Error('No file');
    expect(runsOf(plan)).toEqual([
      [1, 1],
      [4, 3],
      [5, 5],
      [7, 6],
    ]);
    expect([0, 1, 2, 3, 4].map((index) => hunkAt(plan, index))).toEqual([
      {
        oldStart: 2,
        newStart: 2,
        lines: [
          { kind: 'removed', text: 'B' },
          { kind: 'removed', text: 'C' },
          { kind: 'added', text: 'x' },
        ],
      },
      { oldStart: 6, newStart: 5, lines: [{ kind: 'removed', text: 'F' }] },
      // As in the hunks of `parseDiff`: the number of the line that comes after it.
      { oldStart: 8, newStart: 6, lines: [{ kind: 'added', text: 'y' }] },
      { oldStart: 9, newStart: 8, lines: [{ kind: 'removed', text: 'I' }] },
      undefined,
    ]);
    // An application can compare it with the one of an action that runs.
    expect(hunkAt(plan, 0)).toBe(hunkAt(plan, 0));
  });

  test('know the lines of the old file', () => {
    const plan = codePlanner()(input([file], look)).files.get('a');
    const at = (line: number): number | undefined => plan && findLine(plan, { side: 'old', line });
    // a, d, e, g, h
    expect([1, 4, 5, 7, 8].map(at)).toEqual([0, 2, 3, 4, 6]);
    expect([0, 2, 3, 6, 9, 10].map(at)).toEqual(Array.from({ length: 6 }));
    expect(plan && findLine(plan, { side: 'new', line: 5 })).toBe(4);
  });

  test('have the remarks below their own lines, also below one that is gone', () => {
    const places = [
      remark('at C', 'old', 3),
      remark('at B', 'old', 2),
      remark('at x', 'new', 2),
      remark('at d', 'old', 4),
      remark('at I', 'old', 9),
      remark('at 40', 'old', 40),
    ];
    const open = codePlanner()(input([file], { ...look, places }));
    expect(listOf(open.pieces)).toBe(
      'lost at 40, a, change 1, -2 B, at B, -3 C, at C, x, at x, d, at d, e, change 2, -6 F, g, change 3, y, h, change 4, -9 I, at I',
    );
    expect(new Set(open.pieces.map(({ key }) => key)).size).toBe(open.pieces.length);
    const closed = codePlanner()(input([file], { ...look, goneOpen: false, places }));
    expect(listOf(closed.pieces)).toBe(
      'lost at 40, a, change 1, at B, at C, 2 gone, x, at x, d, at d, e, change 2, 1 gone, g, change 3, y, h, change 4, at I, 1 gone',
    );
  });

  test('stay open or closed when lines come or go before them', () => {
    const plan = codePlanner();
    const gone = plan(input([file], look)).pieces.find(({ kind }) => kind === 'gone');
    const open = new Set([openKey(gone?.key ?? '', true)]);
    expect(listOf(plan(input([file], { ...look, open })).pieces)).toContain('2 gone');
    const second = plan(input([file], look)).pieces.filter(({ kind }) => kind === 'gone')[1];
    const closed = new Set([openKey(second?.key ?? '', true)]);
    // The first change was taken back, so the second one stands one line lower.
    const next: CodeFile = {
      path: 'a',
      code: ['a', 'B', 'C', 'd', 'e', 'g', 'y', 'h'],
      addedLines: [7],
      gone: [
        { before: 6, lines: ['F'] },
        { before: 9, lines: ['I'] },
      ],
    };
    const back: CodeReverted = { id: '1', path: 'a', line: 2, added: 1, removed: 2 };
    expect(listOf(plan(input([next], { ...look, open: closed, reverted: [back] })).pieces)).toBe(
      'a, reverted, B, C, d, e, change 1, 1 gone, g, change 2, y, h, change 3, -9 I',
    );
    // A new answer of the application counts for all of them.
    expect(listOf(plan(input([next], { ...look, goneOpen: false, open: closed })).pieces)).not.toContain(
      '-9 I',
    );
  });

  test('can be at the first line, in all of the file, or nowhere', () => {
    expect(listFor({ path: 'a', code: 'x\nb', addedLines: [1], gone: [{ before: 1, lines: ['a'] }] })).toBe(
      'change 1, -1 a, x, b',
    );
    expect(listFor({ path: 'a', code: 'x\ny', addedLines: [[1, 2]] })).toBe('change 1, x, y');
    expect(listFor({ path: 'a', code: 'x\ny', removedLines: [[1, 2]] })).toBe('change 1, x, y');
    expect(listFor({ path: 'a', code: '', gone: [{ before: 1, lines: ['a', 'b'] }] })).toBe(
      'change 1, -1 a, -2 b',
    );
    expect(listFor({ path: 'a', code: 'a\nb' })).toBe('a, b');
    expect(listFor({ path: 'a', code: 'a\nb', addedLines: [], gone: [] })).toBe('a, b');
  });

  test('have no more than some lines in each piece, and the same pieces while they are the same', () => {
    const code = Array.from({ length: 5000 }, (_, at) => `line ${String(at + 1)}`);
    const gone = Array.from({ length: 200 }, (_, at) => ({
      before: at * 25 + 10,
      lines: Array.from({ length: at === 100 ? 1000 : 2 }, (__, line) => `old ${String(line)}`),
    }));
    const addedLines = gone.map(({ before }) => before);
    const large: CodeFile = { path: 'a', code, addedLines, gone };
    const plan = codePlanner();
    const { pieces } = plan(input([large], look));
    expect(pieces.filter(({ kind }) => kind === 'bar')).toHaveLength(200);
    for (const piece of pieces)
      if (piece.kind === 'gone' || piece.kind === 'lines')
        expect(piece.to - piece.from).toBeLessThanOrEqual(sliceSize);
    const again = plan(input([large], { ...look, places: [remark('one', 'new', 4990)] })).pieces;
    expect(again.filter((piece) => !pieces.includes(piece)).length).toBeLessThan(5);
  });
});
