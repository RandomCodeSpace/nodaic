import './focus.ts';
import './rooms.css';
import { StrictMode, createRef, useMemo, useState, type ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  CodeFiles,
  LineRemark,
  LineRemarkField,
  Menu,
  MenuItem,
  SharedMenu,
  Translation,
  useMenu,
  withMoreLines,
  type CodeFile,
  type CodeFilesControl,
  type CodeFilesProps,
  type CodeGroup,
  type CodeLines,
  type CodeMark,
  type CodePlace,
  type CodeReverted,
  type DiffHunk,
  type DiffLine,
} from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

/** The lines of a change. Each fifth one is long, and three of ten changed. */
const hunkOf = (name: string, count: number, first = 1): DiffHunk => ({
  oldStart: first,
  newStart: first,
  title: `${name}()`,
  lines: Array.from({ length: count }, (_, at): DiffLine => {
    const text = `${name} line ${String(at + 1)} end${at % 5 === 0 ? ' many words'.repeat(30) : ''}`;
    return { kind: at % 10 === 3 ? 'removed' : at % 10 === 4 || at % 10 === 5 ? 'added' : 'context', text };
  }),
});
const fileOf = (name: string, count: number): CodeFile => ({
  path: `src/${name}.ts`,
  hunks: [hunkOf(name, count)],
});
/** Files of very different sizes, with names that say their place. */
const many: readonly CodeFile[] = Array.from({ length: 100 }, (_, at) =>
  fileOf(`f${String(at)}`, 5 + ((at * 37) % 23) * 9),
);
const two: readonly CodeFile[] = [fileOf('one', 60), fileOf('two', 60)];

const frames = async (count = 4): Promise<void> => {
  for (let at = 0; at < count; at++) await new Promise((done) => requestAnimationFrame(done));
};
const find = (selector: string, root: ParentNode = document): HTMLElement => {
  const element = root.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
};
const view = (): HTMLElement => find('.nd-listing');
const rows = (): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>('.nd-listing-slice > .nd-listing-line'),
];
const textOf = (row: Element | undefined): string =>
  row?.querySelector('.nd-listing-text')?.textContent ?? '';
const rowOf = (text: string): HTMLElement | undefined =>
  rows().find((row) => textOf(row).startsWith(`${text} end`));
const sideOf = (text: string): HTMLElement => find('.nd-listing-side', rowOf(text));
const headOf = (path: string): HTMLElement => find(`[data-nd-file="${path}"] > .nd-listing-head`);
const fold = (path: string): HTMLElement => find('.nd-listing-fold', headOf(path));
/** Where an element starts, from the upper edge of the view. */
const topOf = (element: Element | undefined): number =>
  (element?.getBoundingClientRect().top ?? Number.NaN) - view().getBoundingClientRect().top;
const areaOf = (): HTMLTextAreaElement | null => document.querySelector('.nd-listing textarea');

const partsOf = (count: number): CodeFile => ({
  path: 'src/one.ts',
  hunks: [hunkOf('a', 5), hunkOf('b', 5, 40)].slice(0, count),
});

const undo = (): { label: string; onClick: () => void }[] => [{ label: 'Undo', onClick: vi.fn() }];

const inView = (element: Element | null): boolean => {
  const top = topOf(element ?? undefined);
  return top >= -1 && top < 580;
};

const withSides = (side: number) => (element: HTMLElement | null) => {
  if (element) element.style.paddingInline = `${String(side)}px`;
};
const present = (): string | null => document.activeElement?.getAttribute('aria-label') ?? null;
/** The first line that a person sees below the head. */
const firstLine = (): HTMLElement | undefined =>
  rows().find((row) => row.getBoundingClientRect().bottom - view().getBoundingClientRect().top > 41);
/** What a person sees at a height of the view. */
const seenAt = (height: number): Element | undefined => {
  const { left, top, width } = view().getBoundingClientRect();
  return document.elementsFromPoint(left + width / 2, top + height)[0];
};
const isFull = (): boolean =>
  Array.from({ length: 12 }, (_, at) => seenAt(5 + at * 48)).every(
    (element) => element !== undefined && element.closest('.nd-listing-file') !== null,
  );
const scrollTo = async (top: number): Promise<void> => {
  view().scrollTop = top;
  await frames(3);
};
/** The view rests after 150 ms. */
const rest = async (): Promise<void> => {
  await new Promise((done) => {
    setTimeout(done, 260);
  });
  await frames(2);
};

const markOf = (line: number, tone: CodeMark['tone'], from?: number): CodeMark => ({
  path: 'run.sh',
  side: 'new',
  line,
  tone,
  label: `Reason ${String(line)}`,
  ...(from !== undefined && { from: { side: 'new', line: from } }),
});
const marked = (): (string | null)[][] =>
  [...document.querySelectorAll('.nd-listing-line[data-tone]')].map((row) => [
    textOf(row),
    row.getAttribute('data-tone'),
    row.querySelector('.nd-hidden')?.textContent ?? null,
  ]);
const ground = (text: string): string => getComputedStyle(rowOf(text) ?? document.body).backgroundColor;

type Own = Omit<
  CodeFilesProps,
  'label' | 'files' | 'groups' | 'size' | 'memory' | 'start' | 'onSeen' | 'control' | 'flush'
> & {
  files?: readonly CodeFile[];
  control?: React.Ref<CodeFilesControl>;
  onSeen?: (path: string) => void;
  memory?: string;
  start?: { path: string; lines?: number };
};
const View = ({ files = many, ...rest_ }: Own): ReactElement => (
  <CodeFiles label="Changes" className="test-box" files={files} {...rest_} />
);

/** An application that keeps the remarks. */
function Remarks({
  files = two,
  onPress,
  wrap,
}: {
  files?: readonly CodeFile[];
  onPress?: (lines: CodeLines) => void;
  wrap?: boolean;
}): ReactElement {
  const [places, setPlaces] = useState<readonly CodePlace[]>([]);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [ready, setReady] = useState<readonly string[]>([]);
  const remove = (id: string): void => setPlaces(places.filter((place) => place.id !== id));
  return (
    <View
      files={files}
      wrap={wrap}
      places={places}
      onLinesPress={(lines) => {
        onPress?.(lines);
        const id = `${lines.path} ${lines.side} ${String(lines.line)}`;
        if (!places.some((place) => place.id === id)) setPlaces([...places, { ...lines, id }]);
      }}
      renderPlace={({ id, line }, isLost) =>
        ready.includes(id) ? (
          <LineRemark
            text={texts[id] ?? ''}
            reason={isLost ? 'The line went away' : undefined}
            onEdit={() => setReady(ready.filter((each) => each !== id))}
            onRemove={() => remove(id)}
          />
        ) : (
          <LineRemarkField
            label={`Remark on line ${String(line)}`}
            reason={isLost ? 'The line went away' : undefined}
            value={texts[id] ?? ''}
            onValueChange={(text) => setTexts({ ...texts, [id]: text })}
            onAdd={() => setReady([...ready, id])}
            onCancel={() => remove(id)}
          />
        )
      }
    />
  );
}

const copyOf = (): string | undefined => {
  const data = new DataTransfer();
  const event = new ClipboardEvent('copy', { bubbles: true, cancelable: true });
  // Firefox ignores the data of an event that a script makes.
  Object.defineProperty(event, 'clipboardData', { value: data });
  view().dispatchEvent(event);
  return event.defaultPrevented ? data.getData('text/plain') : undefined;
};
const select = (from: Element | undefined, to: Element | undefined): void => {
  const [start, last] = [from, to].map((row) => row?.querySelector('.nd-listing-text'));
  if (!start || !last) throw new Error('No line');
  document.getSelection()?.setBaseAndExtent(start, 0, last, last.childNodes.length);
};
const codeOf = (name: string, from: number, to: number): string[] =>
  hunkOf(name, 300)
    .lines.slice(from - 1, to)
    .map(({ text = '' }) => text);

const readFiles = (viewed: boolean): CodeFile[] => [{ ...fileOf('one', 60), viewed }, fileOf('two', 60)];

const firstFold = (): string | null => find('.nd-listing-fold').getAttribute('aria-expanded');

const chosen = (): string[] =>
  [...document.querySelectorAll('[data-nd-chosen]')].map((row) => textOf(row).split(' end')[0] ?? '');

function Choose({ onPress }: { onPress: (lines: CodeLines) => void }): ReactElement {
  const [selected, setSelected] = useState<CodeLines>();
  return (
    <View
      files={two}
      selected={selected}
      onLinesPress={(lines) => {
        onPress(lines);
        setSelected(lines);
      }}
    />
  );
}

const goals = (): string[] =>
  [...document.querySelectorAll('[data-nd-goal]')].map((row) => textOf(row).split(' end')[0] ?? '');

const marksOf = (name: string): string[] => [...(CSS.highlights.get(`nd-code-${name}`) ?? [])].map(String);

const colored = (): number => document.querySelectorAll('[data-kind="keyword"]').length;

beforeEach(async () => {
  await page.viewport(1000, 700);
  setLook('paper', 'light');
});
afterEach(() => {
  document.documentElement.removeAttribute('dir');
  document.getSelection()?.removeAllRanges();
  vi.restoreAllMocks();
});

describe('many files', () => {
  test.each([true, false])('the page has only what is near, up and down, with wrap: %s', async (wrap) => {
    await render(<View wrap={wrap} />);
    await rest();
    expect(view().querySelectorAll('*').length).toBeLessThan(2500);
    expect(isFull()).toBe(true);
    // Each step moves each line by the same way, and no place is empty.
    for (const step of [230, 230, 230, 230, 230, 230, 230, -230, -230, -230, -230, -230]) {
      const line = rows().find((row) => topOf(row) > 300);
      const before = topOf(line);
      await scrollTo(view().scrollTop + step);
      expect(topOf(line) - before, textOf(line)).toBeCloseTo(-step, 0);
      expect(isFull()).toBe(true);
    }
    await scrollTo(1e7);
    await scrollTo(1e7);
    expect(isFull()).toBe(true);
    expect(textOf(rows().at(-1))).toMatch(/^f99 line \d+ end/);
    expect(view().querySelectorAll('*').length).toBeLessThan(2500);
  });

  test('the head of the file stays above its lines, and the next one pushes it away', async () => {
    await render(<View files={two} />);
    await rest();
    const { height } = headOf('src/one.ts').getBoundingClientRect();
    for (const top of [30, 700, 1100]) {
      await scrollTo(top);
      expect(topOf(headOf('src/one.ts')), String(top)).toBeCloseTo(0, 0);
    }
    // The head of the second file comes from below, and never lies on the first one.
    let isPushed = false;
    for (let top = 1100; top < 1500; top += 10) {
      await scrollTo(top);
      if (!document.querySelector('[data-nd-file="src/two.ts"]')) continue;
      const [one, next] = [topOf(headOf('src/one.ts')), topOf(headOf('src/two.ts'))];
      expect(next - one).toBeGreaterThanOrEqual(height - 0.5);
      expect(next).toBeGreaterThanOrEqual(-0.5);
      isPushed ||= one < -5;
    }
    expect(isPushed).toBe(true);
  });

  test('the head of a long file is there while its start is not in the page', async () => {
    await render(<View files={[fileOf('large', 5000), fileOf('two', 60)]} />);
    await scrollTo(50_000);
    await rest();
    const head = headOf('src/large.ts');
    expect(topOf(head)).toBeCloseTo(0, 0);
    expect(head.closest('[data-nd-over]')).not.toBeNull();
    expect(isFull()).toBe(true);
    // It takes no room: back at the start, the first line stands below it.
    for (let at = 0; at < 60 && view().scrollTop > 0; at += 1) await scrollTo(view().scrollTop - 1000);
    expect(topOf(rowOf('large line 1'))).toBeGreaterThan(35);
    expect(topOf(rowOf('large line 1'))).toBeLessThan(80);
  });

  test('says which file a person reads', async () => {
    const seen = vi.fn<(path: string) => void>();
    const control = createRef<CodeFilesControl>();
    await render(<View onSeen={seen} control={control} />);
    await rest();
    expect(seen.mock.calls).toEqual([['src/f0.ts']]);
    control.current?.goTo('src/f40.ts');
    await rest();
    expect(seen).toHaveBeenLastCalledWith('src/f40.ts');
    expect(seen).toHaveBeenCalledTimes(2);
  });

  test('a view with a name keeps its place and what is folded', async () => {
    const own = { memory: 'a review' };
    let screen = await render(<View {...own} />);
    await rest();
    await scrollTo(12_345);
    await rest();
    const line = textOf(firstLine());
    const top = topOf(firstLine());
    await screen.unmount();
    screen = await render(<View {...own} />);
    await rest();
    expect(textOf(firstLine())).toBe(line);
    expect(topOf(firstLine())).toBeCloseTo(top, 0);
    await screen.unmount();
    await render(<View memory="a different review" start={{ path: 'src/f70.ts', lines: 20 }} />);
    await rest();
    expect(rowOf('f70 line 20')).toBeDefined();
    expect(topOf(rowOf('f70 line 21'))).toBeGreaterThan(40);
    expect(topOf(rowOf('f70 line 21'))).toBeLessThan(560);
  });
});

describe('a file folds', () => {
  test('and its head stays below the pointer, also at the end of the list', async () => {
    await render(<View />);
    await rest();
    await scrollTo(6000);
    await rest();
    for (const place of ['middle', 'end']) {
      if (place === 'end') {
        await scrollTo(1e7);
        await scrollTo(1e7);
        await rest();
      }
      const section = seenAt(300)?.closest('[data-nd-file]');
      const path = section?.getAttribute('data-nd-file') ?? '';
      const before = topOf(headOf(path));
      const isOpen = (): string | null =>
        find('.nd-listing-fold', headOf(path)).getAttribute('aria-expanded');
      expect(isOpen(), place).toBe('true');
      headOf(path).click();
      expect(topOf(headOf(path)), place).toBeCloseTo(before, 0);
      expect(isOpen(), place).toBe('false');
      expect(document.querySelector(`[data-nd-file="${path}"] > .nd-listing-box`)).toBeNull();
      await rest();
      expect(topOf(headOf(path)), place).toBeCloseTo(before, 0);
      headOf(path).click();
      expect(topOf(headOf(path)), place).toBeCloseTo(before, 0);
      expect(document.querySelector(`[data-nd-file="${path}"] > .nd-listing-box`)).not.toBeNull();
    }
  });

  test('from the keyboard, and the heads and their controls come in the order of the page', async () => {
    const files = [fileOf('a', 3), fileOf('b', 3)];
    await render(<View files={files} aside={({ path }) => <Button size="small">{`Open ${path}`}</Button>} />);
    await rest();
    const names: (string | null)[] = [];
    for (let at = 0; at < 5; at += 1) {
      await userEvent.tab();
      const { activeElement } = document;
      names.push(activeElement?.getAttribute('aria-label') ?? activeElement?.textContent ?? null);
      if (names.at(-1) === 'src/a.ts') {
        await userEvent.keyboard('{Enter}');
        expect(activeElement?.getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(activeElement);
      }
    }
    expect(names).toEqual(['Changes', 'src/a.ts', 'Open src/a.ts', 'src/b.ts', 'Open src/b.ts']);
  });

  test('not with a press on a control, or while a person selects its path', async () => {
    await render(<View files={two} aside={() => <Button size="small">Open</Button>} />);
    find('.nd-listing-aside button').click();
    find('.nd-listing-aside').click();
    const name = find('.nd-listing-path .nd-hidden');
    document.getSelection()?.selectAllChildren(name);
    name.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    expect(find('.nd-listing-fold').getAttribute('aria-expanded')).toBe('true');
  });

  test('from the start if a person read it, and a new state of the application wins', async () => {
    const screen = await render(<View files={readFiles(true)} />);
    expect(firstFold()).toBe('false');
    headOf('src/one.ts').click();
    expect(firstFold()).toBe('true');
    await screen.rerender(<View files={readFiles(false)} />);
    expect(firstFold()).toBe('true');
    await screen.rerender(<View files={readFiles(true)} />);
    // It is open, because the person opened the file that they read.
    expect(firstFold()).toBe('true');
  });
});

const group = (): HTMLElement | null => document.querySelector('.nd-listing-group');
/** The head of the same path in the second group */
const second = (): HTMLElement => headOf(' done src/one.ts');
const areOpen = (): (string | null)[] =>
  [...document.querySelectorAll('.nd-listing-fold')].map((each) => each.getAttribute('aria-expanded'));

describe('all files', () => {
  const some = Array.from({ length: 400 }, (_, at) => fileOf(`f${String(at)}`, 80));

  test('fold and open at once, and the file of the reader stays in view', async () => {
    const control = createRef<CodeFilesControl>();
    await render(<View files={some} control={control} />);
    await rest();
    control.current?.goTo('src/f200.ts', 50);
    await rest();
    const start = performance.now();
    control.current?.foldAll();
    // The limit is only there to find a cost that grows with the lines.
    expect(performance.now() - start).toBeLessThan(500);
    expect(rows()).toHaveLength(0);
    expect(topOf(headOf('src/f200.ts'))).toBeCloseTo(0, 0);
    await rest();
    expect(isFull()).toBe(true);
    expect(new Set(areOpen())).toEqual(new Set(['false']));
    expect(topOf(headOf('src/f200.ts'))).toBeCloseTo(0, 0);
    control.current?.openAll();
    expect(topOf(headOf('src/f200.ts'))).toBeCloseTo(0, 0);
    await rest();
    expect(new Set(areOpen())).toEqual(new Set(['true']));
    expect(isFull()).toBe(true);
    expect(textOf(firstLine())).toMatch(/^f200 line 1 /);
    // Nothing folds or moves for the lines of the reader if all is open already.
    await scrollTo(view().scrollTop + 700);
    await rest();
    const [line, top] = [firstLine(), topOf(firstLine())];
    control.current?.openAll();
    await rest();
    expect(firstLine()).toBe(line);
    expect(topOf(line)).toBeCloseTo(top, 0);
  });

  test('fold also the ones that the person did not read, and a remark with words or the focus stays', async () => {
    const control = createRef<CodeFilesControl>();
    const files = [{ ...fileOf('one', 60), viewed: true }, fileOf('two', 60), fileOf('three', 60)];
    await render(
      <View
        files={files}
        control={control}
        places={['src/two.ts', 'src/three.ts'].map((path) => ({ id: path, path, side: 'new', line: 3 }))}
        renderPlace={({ id }) => <textarea aria-label={id} />}
      />,
    );
    await rest();
    control.current?.openAll();
    expect(areOpen()).toContain('true');
    expect(areOpen()).not.toContain('false');
    control.current?.goTo('src/two.ts', 3);
    await rest();
    const field = page.getByRole('textbox', { name: 'src/two.ts' });
    await field.fill('Why?');
    control.current?.foldAll();
    await rest();
    expect(areOpen()).toEqual(['false', 'false', 'false']);
    await expect.element(field).toHaveFocus();
    await expect.element(field).toHaveValue('Why?');
    expect(document.querySelectorAll('.nd-listing textarea')).toHaveLength(1);
  });
});

test.each([0, 8, 16, 24])('`flush` stays in the window of a page with %s px at its sides', async (side) => {
  await page.viewport(400, 700);
  const screen = await render(
    <div ref={withSides(side)}>
      <CodeFiles label="Files" files={two} flush />
    </div>,
  );
  await rest();
  const { left, right } = view().getBoundingClientRect();
  const out = Math.max(side - 16, 0);
  expect([left, right]).toEqual([out, 400 - out]);
  await screen.unmount();
});

describe('files in groups', () => {
  const commits = (
    <ul>
      <li>
        <a href="#4c1d9e2">4c1d9e2</a> Test the limits
      </li>
    </ul>
  );
  const groupsOf = (count: number): readonly CodeGroup[] => [
    { id: 'new', files: [fileOf('one', count), fileOf('two', count)] },
    {
      id: 'done',
      title: 'Committed',
      level: 2,
      detail: '2 files, 1 commit',
      content: commits,
      files: [{ path: 'src/one.ts', hunks: [hunkOf('done', count)] }, fileOf('three', count)],
    },
  ];
  const Groups = ({ count = 60, ...rest_ }: Omit<Own, 'files'> & { count?: number }): ReactElement => {
    const groups = useMemo(() => groupsOf(count), [count]);
    return <CodeFiles label="Changes" className="test-box" groups={groups} {...rest_} />;
  };

  test('have a title that scrolls away, and only the head of a file stays', async () => {
    const screen = await render(<Groups count={5} variant="sheet" />);
    await rest();
    const title = page.getByRole('heading', { name: 'Committed', level: 2 }).element();
    expect(document.querySelectorAll('.nd-listing-group')).toHaveLength(1);
    expect(title.parentElement?.offsetHeight).toBe(32);
    expect(group()?.textContent).toContain('2 files, 1 commit');
    await expectNoFaults();
    await screen.unmount();
    const control = createRef<CodeFilesControl>();
    await render(<Groups variant="sheet" control={control} />);
    await rest();
    control.current?.goTo({ path: 'src/one.ts', group: 'done' });
    await rest();
    expect(topOf(second())).toBeCloseTo(0, 0);
    expect(topOf(group() ?? undefined)).toBeLessThan(-32);
    await scrollTo(view().scrollTop + 200);
    expect(topOf(second())).toBeCloseTo(0, 0);
  });

  test('with the name of a file say it one time', async () => {
    const file = { path: 'command', code: ['ls'] };
    await render(<CodeFiles label="Changes" groups={[{ id: 'a', title: 'Command', files: [file] }]} />);
    await expect.element(page.getByRole('group', { name: 'command', exact: true })).toBeVisible();
  });

  test('can have the same path, and each one folds, has places and marks on its own', async () => {
    const control = createRef<CodeFilesControl>();
    const pressed = vi.fn();
    await render(
      <Groups
        count={5}
        control={control}
        onLinesPress={pressed}
        selected={{ path: 'src/one.ts', group: 'done', side: 'new', line: 2 }}
        marks={[{ path: 'src/one.ts', side: 'new', line: 1, tone: 'warning' }]}
        places={[{ id: 'a', path: 'src/one.ts', group: 'done', side: 'new', line: 3 }]}
        renderPlace={() => <p>Remark</p>}
      />,
    );
    await rest();
    expect(chosen()).toEqual(['done line 2']);
    expect(marked().map(([text]) => text?.split(' end')[0])).toEqual(['one line 1']);
    const remark = page.getByText('Remark').element();
    expect(topOf(remark)).toBeGreaterThan(topOf(rowOf('done line 3')));
    sideOf('done line 1').click();
    expect(pressed).toHaveBeenLastCalledWith({ path: 'src/one.ts', group: 'done', side: 'new', line: 1 });
    sideOf('one line 1').click();
    expect(pressed).toHaveBeenLastCalledWith({ path: 'src/one.ts', group: 'new', side: 'new', line: 1 });
    find('.nd-listing-fold', second()).click();
    await rest();
    expect(rowOf('done line 1')).toBeUndefined();
    expect(rowOf('one line 1')).toBeDefined();
    // A screen reader hears which one it is.
    await expect.element(page.getByRole('group', { name: 'src/one.ts, Committed' })).toBeVisible();
    expect(control.current?.goTo({ path: 'src/one.ts', group: 'old' })).toBe(false);
    expect(control.current?.goTo({ path: 'src/one.ts', group: 'done' }, 5)).toBe(true);
    expect(goals()).toEqual([]);
    expect(control.current?.goTo({ path: 'src/one.ts', group: 'done' }, 4)).toBe(true);
    expect(goals()).toEqual(['done line 5']);
    expect(control.current?.goTo('src/one.ts', 1)).toBe(true);
    expect(goals()).toEqual(['one line 1']);
  });

  test('are in the callbacks, and without groups a callback has no more values than before', async () => {
    const calls: unknown[][] = [];
    const log = (...values: unknown[]): null => {
      calls.push(values.map((value) => (typeof value === 'string' ? value : typeof value)));
      return null;
    };
    const more = { onSeen: log, aside: log };
    const screen = await render(<View files={two} {...more} />);
    await rest();
    expect(calls).toContainEqual(['src/one.ts']);
    expect(new Set(calls.map(({ length }) => length))).toEqual(new Set([1]));
    calls.length = 0;
    await screen.rerender(<Groups count={5} {...more} />);
    await rest();
    expect(calls).toContainEqual(['src/one.ts', 'new']);
    expect(new Set(calls.map((values) => values[1]))).toEqual(new Set(['new', 'done']));
  });

  test('are found, seen and asked for on their own, also far away', async () => {
    const control = createRef<CodeFilesControl>();
    const seen = vi.fn();
    const need = vi.fn();
    const long = [
      ...groupsOf(3000),
      { id: 'more', title: 'More', files: [{ path: 'src/one.ts', state: 'waiting' as const }] },
    ];
    await render(
      <CodeFiles
        label="Changes"
        className="test-box"
        groups={long}
        control={control}
        onSeen={seen}
        onNeedLines={need}
      />,
    );
    await rest();
    expect(seen).toHaveBeenLastCalledWith('src/one.ts', 'new');
    expect(view().querySelectorAll('*').length).toBeLessThan(2500);
    expect(need).not.toHaveBeenCalled();
    control.current?.goTo({ path: 'src/one.ts', group: 'more' });
    await rest();
    expect(need.mock.calls).toEqual([['src/one.ts', 'more']]);
    expect(control.current?.find('done line 2999 end')).toEqual({ at: 1, count: 1 });
    await rest();
    expect(inView(rowOf('done line 2999') ?? null)).toBe(true);
    expect(seen).toHaveBeenLastCalledWith('src/one.ts', 'done');
    // A search asks for each file that waits too, but only one time.
    expect(need).toHaveBeenCalledTimes(1);
  });

  test('Tab goes to the content of a group that is not in the page yet, and it stays while it has the focus', async () => {
    await render(<Groups count={3000} wrap />);
    await rest();
    fold(' new src/one.ts').focus();
    await userEvent.tab();
    expect(present()).toBe('src/two.ts');
    await rest();
    await userEvent.tab();
    const link = page.getByRole('link', { name: '4c1d9e2' });
    await expect.element(link).toHaveFocus();
    await rest();
    expect(inView(document.activeElement)).toBe(true);
    await scrollTo(0);
    await rest();
    await expect.element(link).toHaveFocus();
    expect(isFull()).toBe(true);
    await userEvent.tab({ shift: true });
    expect(present()).toBe('src/two.ts');
    // The view is after the focus now.
    await scrollTo(view().scrollHeight);
    await rest();
    await userEvent.tab();
    await expect.element(link).toHaveFocus();
  });

  test('a view with a name keeps the place and the folds of each one', async () => {
    const screen = await render(<Groups memory="groups" />);
    await rest();
    find('.nd-listing-fold').click();
    await rest();
    expect(areOpen().slice(0, 2)).toEqual(['false', 'true']);
    await screen.unmount();
    await render(<Groups memory="groups" />);
    await rest();
    expect(areOpen().slice(0, 2)).toEqual(['false', 'true']);
  });
});

test('a view with a name keeps its place also if it goes away in the middle of a scroll', async () => {
  const screen = await render(<View memory="moves" />);
  await rest();
  await scrollTo(20_000);
  const seen = firstLine();
  const [text, top] = [textOf(seen), topOf(seen)];
  await screen.unmount();
  await render(<View memory="moves" />);
  await rest();
  expect(textOf(firstLine())).toBe(text);
  expect(topOf(firstLine())).toBeCloseTo(top, 0);
});

/** To the middle of the third file. */
const scrollIn = async (): Promise<void> => {
  await rest();
  await scrollTo(10_500);
  await rest();
  expect(textOf(firstLine())).toMatch(/^three /u);
};

describe('a view with a name comes back to the same file', () => {
  const seven = ['one', 'two', 'three', 'four', 'five', 'six', 'seven'];
  const all = seven.map((name) => fileOf(name, 200));

  test('also if the files came in a different order', async () => {
    const files = seven.map((name): CodeFile =>
      name === 'three' ? fileOf(name, 200) : { path: `src/${name}.ts`, state: 'loading' },
    );
    const screen = await render(<View memory="order" files={files} />);
    await rest();
    await screen.rerender(<View memory="order" files={all} />);
    await scrollIn();
    const [text, top] = [textOf(firstLine()), topOf(firstLine())];
    await screen.unmount();
    await render(<View memory="order" files={all} />);
    await rest();
    expect(textOf(firstLine())).toBe(text);
    expect(topOf(firstLine())).toBeCloseTo(top, 0);
  });

  test('also if its lines changed', async () => {
    const screen = await render(<View memory="lines" files={all} />);
    await scrollIn();
    await screen.unmount();
    const files = seven.map((name) => fileOf(name, name === 'three' ? 20 : 200));
    await render(<View memory="lines" files={files} />);
    await rest();
    expect(topOf(headOf('src/three.ts'))).toBeCloseTo(0, 0);
  });
});

describe('long lines', () => {
  test('wrap in a narrow view, and in a wide one each file scrolls to the side alone', async () => {
    await page.viewport(500, 700);
    await render(<View files={two} />);
    await rest();
    expect(find('.nd-listing-box').dataset['ndMode']).toBe('wrap');
    expect(rowOf('one line 1')?.clientHeight).toBeGreaterThan(60);
    await page.viewport(1000, 700);
    await rest();
    const box = find('.nd-listing-box');
    expect(box.dataset['ndMode']).toBe('side');
    expect(rowOf('one line 1')?.clientHeight).toBe(21);
    expect(view().scrollWidth).toBe(view().clientWidth);
    const [side, code] = [sideOf('one line 1'), find('.nd-listing-text', rowOf('one line 1'))];
    const [left, start] = [side.getBoundingClientRect().left, code.getBoundingClientRect().left];
    // The keyboard and the pointer make it a box that scrolls.
    box.focus();
    box.scrollLeft = 300;
    await frames();
    expect(code.getBoundingClientRect().left).toBeCloseTo(start - 300, 0);
    expect(side.getBoundingClientRect().left).toBeCloseTo(left, 0);
    // It covers the letters below it.
    expect(getComputedStyle(side).backgroundImage).toContain('gradient');
    expect(getComputedStyle(side).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    expect(document.querySelectorAll('.nd-listing-box')[1]?.scrollLeft ?? 0).toBe(0);
    // All of the longest line can come into view.
    box.scrollLeft = 1e5;
    const text = document.createRange();
    text.selectNodeContents(code);
    expect(text.getBoundingClientRect().right).toBeLessThanOrEqual(box.getBoundingClientRect().right);
    // A file that comes back is as far to the side as before.
    box.scrollLeft = 200;
    await frames();
    box.blur();
    await scrollTo(1e6);
    await scrollTo(0);
    await rest();
    expect(find('.nd-listing-box').scrollLeft).toBe(200);
  });

  test('wrap in a sheet of each width, and `wrap` can say no', async () => {
    const screen = await render(<View files={two} variant="sheet" />);
    await rest();
    expect(find('.nd-listing-box').dataset['ndMode']).toBe('wrap');
    await screen.rerender(<View files={two} variant="sheet" wrap={false} />);
    await rest();
    expect(find('.nd-listing-box').dataset['ndMode']).toBe('side');
  });

  test('of many letters do not stop the page', async () => {
    const code = ['a', 'x'.repeat(300_000), 'b'];
    await render(<View files={[{ path: 'a.min.js', code }]} wrap />);
    await expect.element(page.getByText('… 200,000 more letters')).toBeInTheDocument();
    select(rows()[0], rows()[2]);
    expect(copyOf()).toBe(code.join('\n'));
  });
});

/** What stands at the left and at the right of a row, with the number and the sign that a person sees. */
const cellsOf = (row: Element | undefined): (string | null)[] =>
  ['old', 'new'].map((half) => {
    const text = row?.querySelector(`[data-nd-half="${half}"]`);
    const side = text?.previousElementSibling;
    if (!text || !side) return null;
    const [number, sign] = [
      getComputedStyle(side, '::after').content,
      getComputedStyle(text, '::before').content,
    ];
    return [number, sign === 'none' ? '' : sign, text.textContent].join(' ').replaceAll('"', '');
  });
const textAt = (text: string, half: 'old' | 'new'): HTMLElement => {
  const own = [...document.querySelectorAll<HTMLElement>(`[data-nd-half="${half}"]`)].find((each) =>
    each.textContent.startsWith(text),
  );
  if (!own) throw new Error(`No ${text}`);
  return own;
};
const leftOf = (element: Element): number => element.getBoundingClientRect().left;

const pressAt = (element: Element | null): void => {
  element?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
};
const textsWith = (name: string): string[] =>
  [...document.querySelectorAll(`.nd-listing-text[${name}]`)].map((each) => {
    const words = each.textContent.split(' ').slice(0, 2).join(' ');
    return `${each.getAttribute('data-nd-half') ?? ''} ${words}`;
  });
const drag = (from: HTMLElement, to: HTMLElement): void => {
  from.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  document.getSelection()?.setBaseAndExtent(from, 0, to, to.childNodes.length);
};
const wanted = (half: 'removed' | 'added', from: number, to: number): string =>
  hunkOf('one', 400)
    .lines.slice(from - 1, to)
    .filter(({ kind }) => kind === 'context' || kind === half)
    .map(({ text = '' }) => text)
    .join('\n');

describe('old and new side by side', () => {
  const lines: DiffLine[] = [
    { kind: 'context', text: 'same line' },
    { kind: 'removed', text: 'color one' },
    { kind: 'removed', text: 'color two' },
    { kind: 'added', text: `color three${' and many words'.repeat(20)}` },
    { kind: 'context', text: 'last line' },
    { kind: 'added', text: 'only new' },
  ];
  const files: readonly CodeFile[] = [
    { path: 'a.css', hunks: [{ oldStart: 8, newStart: 9, lines }] },
    { path: 'b.ts', code: 'complete', gone: [{ before: 1, lines: ['old'] }] },
  ];
  const Wide = ({ files: own = files, ...rest_ }: Own): ReactElement => (
    <View variant="sheet" sideBySide files={own} {...rest_} />
  );

  test('from 1,100 px of the view, and in a more narrow one there is one column', async () => {
    await page.viewport(1100, 700);
    const said = vi.fn<(isShown: boolean) => void>();
    const screen = await render(<Wide onSideBySideChange={said} />);
    await rest();
    expect(said.mock.calls).toEqual([[true]]);
    expect(rows().slice(0, 5).map(cellsOf)).toEqual([
      ['8  same line', '9  same line'],
      ['9 − / removed color one', `10 + / added ${lines[3]?.text ?? ''}`],
      ['10 − / removed color two', null],
      ['11  last line', '11  last line'],
      [null, '12 + / added only new'],
    ]);
    // Five elements for two sides, and three for one
    expect(
      rows()
        .slice(0, 5)
        .map((row) => row.querySelectorAll(':scope > *').length + 1),
    ).toEqual([5, 5, 3, 5, 3]);
    await page.viewport(1099, 700);
    await rest();
    expect(document.querySelector('[data-nd-half]')).toBeNull();
    expect(rows()).toHaveLength(7);
    expect(said.mock.calls).toEqual([[true], [false]]);
    await page.viewport(1100, 700);
    await rest();
    expect(document.querySelectorAll('[data-nd-half]')).toHaveLength(8);
    await screen.rerender(<Wide sideBySide={false} onSideBySideChange={said} />);
    expect(said.mock.calls).toEqual([[true], [false], [true], [false]]);
  });

  test('both sides are as high and as wide, an empty one has its own ground, and nothing scrolls to the side', async () => {
    await page.viewport(1300, 700);
    await render(<Wide />);
    await rest();
    const [old, fresh] = [textAt('color one', 'old'), textAt('color three', 'new')];
    expect(fresh.offsetHeight).toBeGreaterThan(40);
    expect(old.offsetHeight).toBe(fresh.offsetHeight);
    expect(old.offsetWidth).toBe(fresh.offsetWidth);
    expect(leftOf(textAt('only new', 'new'))).toBeCloseTo(leftOf(fresh), 0);
    expect(leftOf(textAt('last line', 'new'))).toBeCloseTo(leftOf(fresh), 0);
    // Each number stands directly before its text, and the new side starts in the middle.
    const middle = view().getBoundingClientRect().left + view().clientWidth / 2;
    for (const text of document.querySelectorAll('[data-nd-half]')) {
      const side = text.previousElementSibling?.getBoundingClientRect();
      const start =
        text.getAttribute('data-nd-half') === 'new' ? middle : view().getBoundingClientRect().left;
      expect(side?.left, text.textContent).toBeCloseTo(start, 0);
      expect(side?.right, text.textContent).toBeCloseTo(leftOf(text), 0);
    }
    expect(view().scrollWidth).toBe(view().clientWidth);
    expect(document.querySelector('[data-nd-mode="side"]')).toBeNull();
    // The changed words have their mark at both sides.
    expect(old.querySelector('.nd-listing-word')?.textContent).toBe('one');
    expect(fresh.querySelector('.nd-listing-word')?.textContent).toMatch(/^three/);
    // A complete file has no old side, and its old lines are where they were.
    page
      .getByRole('button', { name: '1 line removed here' })
      .element()
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await expect.element(page.getByText('old', { exact: true })).toBeVisible();
    await expectNoFaults();
  });

  test('a press and a remark are on their own side, and the numbers are one stop in the order of the rows', async () => {
    await page.viewport(1300, 700);
    const pressed = vi.fn();
    await render(
      <Wide
        onLinesPress={pressed}
        places={[
          { id: 'a', path: 'a.css', side: 'old', line: 9 },
          { id: 'b', path: 'a.css', side: 'new', line: 10 },
        ]}
        renderPlace={({ id }) => <p>Remark {id}</p>}
      />,
    );
    await rest();
    const [left, right] = ['Remark a', 'Remark b'].map((name) => page.getByText(name).element());
    if (!left || !right) throw new Error('No remark');
    const middle = view().getBoundingClientRect().left + view().clientWidth / 2;
    expect(left.getBoundingClientRect().right).toBeLessThan(middle);
    expect(leftOf(right)).toBeGreaterThan(middle);
    expect(topOf(left)).toBeGreaterThan(topOf(textAt('color three', 'new')));
    const buttons = document.querySelectorAll('button.nd-listing-side');
    expect([...buttons].map((each) => each.getAttribute('aria-label'))).toEqual([
      'Comment on line 9',
      'Comment on removed line 9',
      'Comment on line 10',
      'Comment on removed line 10',
      'Comment on line 11',
      'Comment on line 12',
      'Comment on line 1',
    ]);
    const number = (text: string, half: 'old' | 'new'): Element | null =>
      textAt(text, half).previousElementSibling;
    pressAt(number('color one', 'old'));
    expect(pressed).toHaveBeenLastCalledWith({ path: 'a.css', side: 'old', line: 9 });
    pressAt(number('color three', 'new'));
    expect(pressed).toHaveBeenLastCalledWith({ path: 'a.css', side: 'new', line: 10 });
    pressAt(number('last line', 'old'));
    expect(pressed).toHaveBeenLastCalledWith({ path: 'a.css', side: 'new', line: 11 });
    const first = number('same line', 'new');
    if (first instanceof HTMLElement) first.focus();
    const names: (string | null)[] = [];
    for (let at = 0; at < 4; at += 1) {
      await userEvent.keyboard('{ArrowDown}');
      names.push(present());
    }
    expect(names).toEqual([
      'Comment on removed line 9',
      'Comment on line 10',
      'Comment on removed line 10',
      'Comment on line 11',
    ]);
  });

  test('a jump, a selected range and a mark are only on their side, and a search finds both', async () => {
    await page.viewport(1300, 700);
    const control = createRef<CodeFilesControl>();
    await render(
      <Wide
        control={control}
        selected={{ path: 'a.css', side: 'new', line: 11, from: { side: 'new', line: 10 } }}
        marks={[{ path: 'a.css', side: 'old', line: 10, tone: 'danger', label: 'Look here' }]}
      />,
    );
    await rest();
    expect(textsWith('data-nd-chosen')).toEqual(['new color three', 'new last line']);
    expect(textsWith('data-tone')).toEqual(['old color two']);
    expect(control.current?.goTo('a.css', 9, 'old')).toBe(true);
    expect(textsWith('data-nd-goal')).toEqual(['old color one']);
    expect(document.querySelectorAll('[aria-current="location"]')).toHaveLength(1);
    expect(control.current?.find('color')).toEqual({ at: 1, count: 3 });
    // A line without a change counts one time, and has the mark at both sides.
    expect(control.current?.find('last line')).toEqual({ at: 1, count: 1 });
    if (typeof Highlight !== 'undefined') expect(marksOf('current')).toEqual(['last line', 'last line']);
  });

  test('a copy has only the side where the selection started, also over what is not in the page', async () => {
    await page.viewport(1300, 700);
    await render(<Wide files={[fileOf('one', 400)]} />);
    await rest();
    drag(textAt('one line 3 ', 'old'), textAt('one line 8 ', 'old'));
    expect(copyOf()).toBe(wanted('removed', 3, 8));
    expect(getComputedStyle(textAt('one line 5 ', 'new')).userSelect).toBe('none');
    // The pointer went to the other side.
    drag(textAt('one line 3 ', 'old'), textAt('one line 8 ', 'new'));
    expect(copyOf()).toBe(wanted('removed', 3, 8));
    drag(textAt('one line 3 ', 'new'), textAt('one line 8 ', 'old'));
    expect(copyOf()).toBe(wanted('added', 3, 7));
    textAt('one line 3 ', 'new').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    view().focus();
    await userEvent.keyboard('{Control>}a{/Control}');
    expect(copyOf()).toBe(wanted('added', 1, 400));
  });

  test('the line of the reader stays when the view gets wide', async () => {
    await page.viewport(1000, 700);
    await render(<Wide files={[fileOf('zero', 200), fileOf('one', 200)]} wrap />);
    await rest();
    await scrollTo(3000);
    await rest();
    const seen = textOf(rows().find((row) => topOf(row) >= 32));
    await page.viewport(1300, 700);
    await rest();
    expect(document.querySelector('[data-nd-half]')).not.toBeNull();
    const own = [...document.querySelectorAll('.nd-listing-text')].find((each) => each.textContent === seen);
    expect(own).toBeDefined();
    expect(topOf(own)).toBeGreaterThanOrEqual(-60);
    expect(topOf(own)).toBeLessThan(200);
  });
});

describe('a place below a line', () => {
  test('opens with a press on the number, takes the focus and moves nothing above it', async () => {
    const press = vi.fn<(lines: CodeLines) => void>();
    await render(<Remarks onPress={press} />);
    await rest();
    const tops = ['one line 2', 'one line 7'].map((name) => topOf(rowOf(name)));
    await userEvent.hover(sideOf('one line 7'));
    expect(['one line 2', 'one line 7'].map((name) => topOf(rowOf(name)))).toEqual(tops);
    await page.getByRole('button', { name: 'Comment on line 6', exact: true }).first().click();
    expect(press.mock.lastCall?.[0]).toEqual({ path: 'src/one.ts', side: 'new', line: 6 });
    const field = page.getByRole('textbox', { name: 'Remark on line 6' });
    await expect.element(field).toHaveFocus();
    expect(['one line 2', 'one line 7'].map((name) => topOf(rowOf(name)))).toEqual(tops);
    expect(topOf(field.element())).toBeGreaterThan(tops[1] ?? 0);
    await userEvent.keyboard('Why?{Control>}{Enter}{/Control}');
    await expect.element(page.getByText('Why?')).toBeVisible();
    await page.getByRole('button', { name: 'Remove the comment' }).click();
    await expect.element(page.getByText('Why?')).not.toBeInTheDocument();
    await expectNoFaults();
  });

  test('on a removed line has the old number', async () => {
    const press = vi.fn<(lines: CodeLines) => void>();
    await render(<Remarks onPress={press} />);
    await page.getByRole('button', { name: 'Comment on removed line 4', exact: true }).first().click();
    expect(press.mock.lastCall?.[0]).toEqual({ path: 'src/one.ts', side: 'old', line: 4 });
  });

  test('stays while a person writes, also far away, and the next letter brings it back', async () => {
    await render(<Remarks files={many} />);
    await rest();
    find('button.nd-listing-side').click();
    await rest();
    const field = document.activeElement;
    expect(field?.matches('textarea')).toBe(true);
    await userEvent.keyboard('one');
    // Firefox brings the last letter into view a moment later, and would take the scroll back.
    await frames(2);
    await scrollTo(30_000);
    await rest();
    expect(document.activeElement).toBe(field);
    // A busy browser tells the end of a scroll late.
    await expect.poll(() => field?.closest('[data-nd-away]')).not.toBeNull();
    expect(isFull()).toBe(true);
    await userEvent.keyboard(' two');
    await rest();
    expect(document.activeElement).toBe(field);
    expect(field instanceof HTMLTextAreaElement && field.value).toBe('one two');
    expect(topOf(field ?? undefined)).toBeGreaterThan(40);
    expect(topOf(field ?? undefined)).toBeLessThan(560);
  });

  test('Escape goes back to the line and keeps the text, and an empty one closes', async () => {
    await render(<Remarks />);
    await rest();
    sideOf('one line 7').click();
    const field = page.getByRole('textbox');
    await expect.element(field).toHaveFocus();
    await userEvent.keyboard('a{Escape}');
    expect(document.activeElement).toBe(sideOf('one line 7'));
    await expect.element(field).toHaveValue('a');
    await field.fill('');
    await userEvent.keyboard('{Escape}');
    await expect.element(field).not.toBeInTheDocument();
    await expect.poll(() => document.activeElement).toBe(sideOf('one line 7'));
  });

  test('that lost its line stands at the start of the file, with its text, the focus and the caret', async () => {
    const screen = await render(<Remarks />);
    await rest();
    sideOf('one line 11').click();
    const field = page.getByRole('textbox');
    await field.fill('a text');
    const own = field.element();
    if (own instanceof HTMLTextAreaElement) own.setSelectionRange(2, 2);
    await screen.rerender(<Remarks files={[fileOf('one', 5), fileOf('two', 60)]} />);
    await expect.element(page.getByText('The line went away')).toBeVisible();
    expect(field.element()).toBe(own);
    expect(document.activeElement).toBe(own);
    expect(own instanceof HTMLTextAreaElement && own.selectionStart).toBe(2);
    expect(topOf(own)).toBeLessThan(topOf(rowOf('one line 1')));
  });
});

test('the field for a remark starts with one line of 32 px, and grows with its text', async () => {
  await render(<Remarks />);
  await rest();
  sideOf('one line 7').click();
  const field = page.getByRole('textbox');
  await expect.element(field).toHaveFocus();
  const heightOf = (): number => field.element().getBoundingClientRect().height;
  expect(heightOf()).toBe(32);
  await userEvent.keyboard('One{Shift>}{Enter}{/Shift}Two');
  await expect.poll(heightOf).toBe(52);
  await userEvent.clear(field);
  await expect.poll(heightOf).toBe(32);
});

describe('typed words are never lost', () => {
  /** Its words are only in the page, and not in the application. */
  const loose: readonly CodePlace[] = [{ id: 'a', path: 'src/one.ts', side: 'new', line: 6 }];
  const Loose = ({ viewed = false }): ReactElement => (
    <View
      files={[{ ...fileOf('one', 60), viewed }, fileOf('two', 60)]}
      places={loose}
      renderPlace={() => <textarea aria-label="Remark" />}
    />
  );

  test.each(['a press on the head', 'the application'])('in a file that folds: %s', async (by) => {
    const screen = await render(<Loose />);
    await rest();
    const own = areaOf();
    own?.focus();
    await userEvent.keyboard('one');
    if (by === 'the application') await screen.rerender(<Loose viewed />);
    else await userEvent.click(headOf('src/one.ts'), { position: { x: 500, y: 20 } });
    await expect.poll(() => rowOf('one line 1')).toBeUndefined();
    expect(find('.nd-listing-fold').getAttribute('aria-expanded')).toBe('false');
    // The remark stands below the head of its file.
    expect(areaOf()).toBe(own);
    expect(topOf(own ?? undefined)).toBeLessThan(topOf(headOf('src/two.ts')));
    expect(document.activeElement).toBe(by === 'the application' ? own : find('.nd-listing-fold'));
    own?.focus();
    await userEvent.keyboard(' two');
    expect(own?.value).toBe('one two');
    await expectNoFaults();
    await userEvent.keyboard('{Escape}');
    expect(document.activeElement).toBe(find('.nd-listing-fold'));
    find('.nd-listing-fold').click();
    await rest();
    expect(areaOf()).toBe(own);
    expect(topOf(own ?? undefined)).toBeGreaterThan(topOf(rowOf('one line 7')));
  });

  test('an empty remark goes away with the lines', async () => {
    await render(<Loose />);
    await rest();
    areaOf()?.focus();
    find('.nd-listing-fold').focus();
    await userEvent.keyboard('{Enter}');
    expect(areaOf()).toBeNull();
    await userEvent.keyboard('{Enter}');
    expect(areaOf()).not.toBeNull();
  });
});

describe('the focus stays in the view', () => {
  test('when the file of an open remark goes away: at the file in its place, or at the view', async () => {
    const files = [fileOf('zero', 5), ...two];
    const [zero, , last] = files;
    const screen = await render(<Remarks files={files} />);
    await rest();
    sideOf('one line 1').click();
    await expect.element(page.getByRole('textbox')).toHaveFocus();
    await userEvent.keyboard('a');
    await screen.rerender(<Remarks files={[zero, last].flatMap((file) => file ?? [])} />);
    await expect.poll(() => document.activeElement).toBe(fold('src/two.ts'));
    // Without a file after it, the one before
    await screen.rerender(<Remarks files={zero ? [zero] : []} />);
    await expect.poll(() => document.activeElement).toBe(fold('src/zero.ts'));
    await screen.rerender(<Remarks files={[]} />);
    await expect.poll(() => document.activeElement).toBe(view());
  });

  test('when a button goes away with its hunk, and when a remark is ready', async () => {
    const screen = await render(<View files={[partsOf(2)]} hunkActions={undo} />);
    await rest();
    const button = page.getByRole('button', { name: 'Undo' }).nth(1).element();
    if (button instanceof HTMLElement) button.focus();
    await screen.rerender(<View files={[partsOf(1)]} hunkActions={undo} />);
    await expect.poll(() => document.activeElement).toBe(fold('src/one.ts'));
    await screen.unmount();
    await render(<Remarks />);
    await rest();
    sideOf('one line 7').click();
    await expect.element(page.getByRole('textbox')).toHaveFocus();
    await userEvent.keyboard('Why?{Control>}{Enter}{/Control}');
    await expect.poll(() => document.activeElement).toBe(sideOf('one line 7'));
    // A button that opens the field again goes away with it, and the field has the focus.
    await page.getByRole('button', { name: 'Edit the comment' }).click();
    await expect.element(page.getByRole('textbox')).toHaveFocus();
  });

  test('and a far jump goes to its place, also from a button that then leaves the page', async () => {
    const control = createRef<CodeFilesControl>();
    await render(<View control={control} hunkActions={undo} />);
    await rest();
    find('.nd-listing-bar button').focus();
    expect(control.current?.goTo('src/f60.ts')).toBe(true);
    await rest();
    expect(topOf(headOf('src/f60.ts'))).toBeCloseTo(0, 0);
    expect(document.activeElement).toBe(view());
    // A wheel and a key of the browser scroll in the same way.
    await scrollTo(0);
    await rest();
    find('.nd-listing-bar button').focus();
    // WebKit scrolls to a new focus only in the next picture.
    await rest();
    await scrollTo(20_000);
    await rest();
    expect(view().scrollTop).toBeGreaterThan(19_000);
    expect(document.activeElement).toBe(view());
  });

  test('a press on the page takes it away', async () => {
    const screen = await render(<View files={two} />);
    await rest();
    fold('src/one.ts').focus();
    fold('src/one.ts').blur();
    await screen.rerender(<View files={two.slice(1)} />);
    await frames();
    expect(document.activeElement).toBe(document.body);
  });
});

describe('the keyboard reaches each file', () => {
  const long = [fileOf('a', 3000), fileOf('b', 3000), fileOf('c', 5)];

  test('Up and Down on a head go to the head of the file before and after it', async () => {
    await render(<View files={long} />);
    await rest();
    find('.nd-listing-fold').focus();
    for (const [key, path] of [
      ['{ArrowDown}', 'src/b.ts'],
      ['{ArrowDown}', 'src/c.ts'],
      ['{ArrowDown}', 'src/c.ts'],
      ['{ArrowUp}', 'src/b.ts'],
      ['{ArrowUp}', 'src/a.ts'],
      ['{ArrowUp}', 'src/a.ts'],
    ] as const) {
      await userEvent.keyboard(key);
      expect(present()).toBe(path);
      expect(inView(document.activeElement), path).toBe(true);
      expect(isFull()).toBe(true);
      await rest();
      expect(present()).toBe(path);
    }
  });

  test('Tab goes on to a file that is not in the page yet, and back', async () => {
    await render(
      <>
        <View files={long} />
        <button type="button">After</button>
      </>,
    );
    await rest();
    find('.nd-listing-fold').focus();
    const forward: (string | null)[] = [];
    // In a wide view, the lines of a file with long lines are a stop too, because they scroll to the side.
    for (let at = 0; at < 5; at += 1) {
      await userEvent.tab();
      if (document.activeElement?.matches('.nd-listing-fold')) forward.push(present());
      await rest();
    }
    expect(forward).toEqual(['src/b.ts', 'src/c.ts']);
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'After' })).toHaveFocus();
    fold('src/c.ts').focus();
    const back: (string | null)[] = [];
    for (let at = 0; at < 4; at += 1) {
      await userEvent.tab({ shift: true });
      if (document.activeElement?.matches('.nd-listing-fold')) back.push(present());
      expect(inView(document.activeElement?.closest('.nd-listing-head') ?? view())).toBe(true);
      await rest();
    }
    expect(back).toEqual(['src/b.ts', 'src/a.ts']);
  });
});

test('the words of a remark have their own direction on a page from right to left', async () => {
  document.documentElement.dir = 'rtl';
  await render(
    <>
      <LineRemark text="A text" reason="Line 900 went away." />
      <LineRemarkField
        label="Remark"
        value="A text."
        reason="Line 9 went away."
        onValueChange={vi.fn()}
        onAdd={vi.fn()}
        onCancel={vi.fn()}
      />
    </>,
  );
  for (const part of document.querySelectorAll('.nd-remark-reason, .nd-remark-text, textarea'))
    expect(getComputedStyle(part).direction, part.className).toBe('ltr');
});

describe('a press on a number', () => {
  test('chooses a line, and with Shift a range', async () => {
    const press = vi.fn<(lines: CodeLines) => void>();
    await render(<Choose onPress={press} />);
    await rest();
    await page.getByRole('button', { name: 'Line 6', exact: true }).first().click();
    expect(chosen()).toEqual(['one line 7']);
    await userEvent.keyboard('{Shift>}');
    await userEvent.click(sideOf('one line 11'));
    await userEvent.keyboard('{/Shift}');
    expect(press.mock.lastCall?.[0]).toEqual({
      path: 'src/one.ts',
      side: 'new',
      line: 10,
      from: { side: 'new', line: 6 },
    });
    expect(chosen()).toEqual(['one line 7', 'one line 8', 'one line 9', 'one line 10', 'one line 11']);
    expect(document.getSelection()?.isCollapsed ?? true).toBe(true);
    await expectNoFaults();
  });

  test('is one stop for Tab, and the arrows go on, also to the next file', async () => {
    const press = vi.fn<(lines: CodeLines) => void>();
    await render(<Choose onPress={press} />);
    await rest();
    expect(view().querySelectorAll('.nd-listing-side[tabindex="0"]')).toHaveLength(1);
    sideOf('one line 1').focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(press.mock.lastCall?.[0]).toEqual({ path: 'src/one.ts', side: 'new', line: 3 });
    await userEvent.keyboard('{End}');
    expect(document.activeElement).toBe(sideOf('one line 60'));
    expect(topOf(rowOf('one line 60'))).toBeGreaterThan(40);
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(sideOf('two line 1'));
    await userEvent.keyboard('{ArrowUp}{Home}');
    expect(document.activeElement).toBe(sideOf('one line 1'));
    expect(topOf(rowOf('one line 1'))).toBeGreaterThanOrEqual(40);
    expect(view().querySelectorAll('.nd-listing-side[tabindex="0"]')).toHaveLength(1);
  });

  test('lines have a color of the application, also without a diff, and nothing else draws for a new one', async () => {
    const files = [
      { path: 'run.sh', code: Array.from({ length: 60 }, (_, at) => `line ${String(at + 1)} end`) },
    ];
    const screen = await render(
      <View files={files} marks={[markOf(3, 'danger'), markOf(8, 'attention', 6)]} />,
    );
    expect(marked()).toEqual([
      ['line 3 end', 'danger', 'Reason 3'],
      ['line 6 end', 'attention', 'Reason 8'],
      ['line 7 end', 'attention', 'Reason 8'],
      ['line 8 end', 'attention', 'Reason 8'],
    ]);
    expect(new Set(['line 3', 'line 7', 'line 9'].map(ground)).size).toBe(3);
    await expectNoFaults();
    const changed: MutationRecord[] = [];
    const observer = new MutationObserver((all) => void changed.push(...all));
    observer.observe(view(), { subtree: true, childList: true, attributes: true, characterData: true });
    // The same marks as new objects
    await screen.rerender(<View files={files} marks={[markOf(3, 'danger'), markOf(8, 'attention', 6)]} />);
    await frames(2);
    expect(changed).toEqual([]);
    await screen.rerender(<View files={files} marks={[markOf(3, 'danger')]} />);
    await frames(2);
    expect(marked()).toHaveLength(1);
    // Only the words and the color of the old mark go away.
    expect(changed.some(({ addedNodes }) => addedNodes.length > 0)).toBe(false);
    observer.disconnect();
  });

  test('a jump and a chosen line do not hide the color of a mark', async () => {
    const control = createRef<CodeFilesControl>();
    await render(
      <View
        files={[{ path: 'run.sh', code: 'one end\ntwo end\nthree end' }]}
        marks={[markOf(2, 'danger'), markOf(3, 'danger')]}
        selected={{ path: 'run.sh', side: 'new', line: 3 }}
        control={control}
      />,
    );
    await rest();
    const before = ground('two');
    expect(ground('three')).toBe(before);
    control.current?.goTo('run.sh', 2);
    expect(rowOf('two')?.hasAttribute('data-nd-flash')).toBe(true);
    expect(getComputedStyle(rowOf('two') ?? document.body, '::after').content).toBe('none');
    expect(ground('two')).toBe(before);
    control.current?.goTo('run.sh', 1);
    expect(getComputedStyle(rowOf('one') ?? document.body, '::after').content).toBe('""');
  });

  test('with a finger, all of the line is the number, but not while a text is selected', async () => {
    const press = vi.fn<(lines: CodeLines) => void>();
    await render(<Choose onPress={press} />);
    const code = find('.nd-listing-text', rowOf('one line 3'));
    const tap = (pointerType: string): boolean =>
      code.dispatchEvent(new PointerEvent('click', { bubbles: true, pointerType, detail: 1 }));
    tap('mouse');
    expect(press).not.toHaveBeenCalled();
    tap('touch');
    expect(press.mock.lastCall?.[0]).toMatchObject({ path: 'src/one.ts', line: 3 });
    document.getSelection()?.selectAllChildren(code);
    tap('touch');
    expect(press).toHaveBeenCalledOnce();
  });

  test('all other keys are for the application', async () => {
    const heard: string[] = [];
    const listen = (event: KeyboardEvent): void => {
      if (!event.defaultPrevented) heard.push(event.key);
    };
    document.addEventListener('keydown', listen);
    await render(<View files={two} />);
    view().focus();
    await userEvent.keyboard('jk{ArrowDown}{ArrowUp}n');
    find('.nd-listing-fold').focus();
    await userEvent.keyboard('jk');
    document.removeEventListener('keydown', listen);
    expect(heard).toEqual(['j', 'k', 'ArrowDown', 'ArrowUp', 'n', 'j', 'k']);
  });
});

describe('the application goes', () => {
  test('to a file, to a line and to a range, also of a folded file', async () => {
    const control = createRef<CodeFilesControl>();
    const files = many.map((file, at) => (at === 60 ? { ...file, viewed: true } : file));
    await render(<View files={files} control={control} />);
    expect(control.current?.goTo('src/f50.ts')).toBe(true);
    expect(topOf(headOf('src/f50.ts'))).toBeCloseTo(0, 0);
    await rest();
    expect(topOf(headOf('src/f50.ts'))).toBeCloseTo(0, 0);
    // The new numbers have no removed lines: the fourth line went away.
    expect(control.current?.goTo('src/f60.ts', 10)).toBe(true);
    await rest();
    expect(goals()).toEqual(['f60 line 11']);
    const line = rowOf('f60 line 11');
    expect(line?.getAttribute('aria-current')).toBe('location');
    expect(topOf(line)).toBeGreaterThan(41);
    expect(topOf(line)).toBeLessThan(560);
    expect(control.current?.goTo('src/f60.ts', [11, 13])).toBe(true);
    expect(goals()).toEqual(['f60 line 12', 'f60 line 13', 'f60 line 14', 'f60 line 15']);
    expect(document.querySelectorAll('[aria-current]')).toHaveLength(1);
    expect(control.current?.goTo('src/f60.ts', 4, 'old')).toBe(true);
    expect(goals()).toEqual(['f60 line 4']);
    expect(control.current?.goTo('src/none.ts')).toBe(false);
    // A line on the screen does not scroll.
    const { scrollTop } = view();
    control.current?.goTo('src/f60.ts', 6);
    expect(view().scrollTop).toBe(scrollTop);
  });

  test('to a line that comes later', async () => {
    const control = createRef<CodeFilesControl>();
    const ask = vi.fn<(path: string) => void>();
    const waiting = many.map((file, at): CodeFile => (at < 3 ? file : { path: file.path, state: 'waiting' }));
    const screen = await render(<View files={waiting} control={control} onNeedLines={ask} />);
    expect(control.current?.goTo('src/f80.ts', 30)).toBe(true);
    await rest();
    expect(ask).toHaveBeenCalledWith('src/f80.ts');
    expect(ask.mock.calls.length).toBeLessThan(12);
    // It asks one time for each file.
    expect(new Set(ask.mock.calls.flat()).size).toBe(ask.mock.calls.length);
    await screen.rerender(
      <View
        files={waiting.map((file, at) => (at === 80 ? (many[80] ?? file) : Object.assign({}, file)))}
        control={control}
        onNeedLines={ask}
      />,
    );
    await rest();
    expect(goals()).toHaveLength(1);
    // The other files are new objects, but nobody asks for them again.
    expect(new Set(ask.mock.calls.flat()).size).toBe(ask.mock.calls.length);
    expect(topOf(document.querySelector('[data-nd-goal]') ?? undefined)).toBeGreaterThan(41);
  });

  test('to the next change and to the one before, over the files', async () => {
    const control = createRef<CodeFilesControl>();
    const files = [fileOf('one', 20), { ...fileOf('folded', 20), viewed: true }, fileOf('two', 60)];
    await render(<View files={files} control={control} />);
    await rest();
    const go = (step?: 1 | -1): string => {
      const result = control.current?.nextChange(step);
      return `${String(result)} ${goals()[0] ?? ''}`;
    };
    const all = ['one line 4', 'one line 14', 'two line 4', 'two line 14', 'two line 24'];
    expect(all.map(() => go())).toEqual(all.map((name) => `true ${name}`));
    expect(goals()).toEqual(['two line 24', 'two line 25', 'two line 26']);
    expect([go(-1), go(-1), go(-1), go(-1)]).toEqual([
      'true two line 14',
      'true two line 4',
      'true one line 14',
      'true one line 4',
    ]);
    expect(go(-1)).toBe('false one line 4');
  });
});

/** What the application hides while it shows something else. */
const boxAround = (): HTMLElement => view().parentElement ?? document.body;

/** So many changed lines, each with 95 letters: a wide view needs fewer rows for them. */
const linesOf = (kind: 'added' | 'removed', count: number): DiffLine[] =>
  Array.from({ length: count }, (_, at) => ({
    kind,
    text: `${kind} ${String(at + 1)} `.padEnd(95, 'some words of it '),
  }));
const longFile = (lines: DiffLine[]): CodeFile => ({
  path: 'src/long.ts',
  hunks: [{ oldStart: 1, newStart: 1, lines }],
});
const added = [longFile(linesOf('added', 1500))];
const both = [longFile([...linesOf('removed', 750), ...linesOf('added', 750)])];
/** The first line below the head, and its place. */
const reads = (): { text: string; top: number } => {
  const from = headOf('src/long.ts').getBoundingClientRect().bottom + 1;
  const row = rows().find((each) => each.getBoundingClientRect().bottom > from);
  const texts = [...(row?.querySelectorAll('.nd-listing-text') ?? [])].map((each) => each.textContent);
  return { text: texts.find(Boolean) ?? '', top: topOf(row) };
};
const placeOf = (text: string): number =>
  topOf(
    rows().find((row) => [...row.querySelectorAll('.nd-listing-text')].some((e) => e.textContent === text)),
  );

/** The person scrolls, and it rests or not. */
const scrollFar = async (isResting: boolean): Promise<{ text: string; top: number }> => {
  await rest();
  for (let at = 1; at <= 3; at += 1) await scrollTo(at * 9000);
  if (isResting) await rest();
  return reads();
};
/** The same line is there, at most one row away. */
const expectSame = async ({ text, top }: { text: string; top: number }): Promise<void> => {
  expect(text).not.toBe('');
  await rest();
  expect(Math.abs(placeOf(text) - top)).toBeLessThanOrEqual(22);
  expect(isFull()).toBe(true);
};

describe('the line that a person reads stays in its place', () => {
  const cases = [true, false].flatMap((isResting) => [
    { from: 490, to: 640, isResting },
    { from: 640, to: 490, isResting },
    { from: 700, to: 900, isResting },
  ]);
  test.each(cases)(
    'with a width from $from to $to px, at rest: $isResting',
    async ({ from, to, isResting }) => {
      await render(<View files={added} />);
      boxAround().style.width = `${String(from)}px`;
      const seen = await scrollFar(isResting);
      boxAround().style.width = `${String(to)}px`;
      await expectSame(seen);
    },
  );

  test.each([true, false])('with a new width while nobody sees it, at rest: %s', async (isResting) => {
    await render(<View files={added} />);
    boxAround().style.width = '490px';
    const seen = await scrollFar(isResting);
    boxAround().style.display = 'none';
    await rest();
    boxAround().style.width = '640px';
    boxAround().style.removeProperty('display');
    await expectSame(seen);
  });

  test.each([true, false])('when long lines break or not, at rest: %s', async (isResting) => {
    await page.viewport(640, 700);
    const screen = await render(<View files={added} wrap />);
    let seen = await scrollFar(isResting);
    await screen.rerender(<View files={added} wrap={false} />);
    await expectSame(seen);
    seen = reads();
    await screen.rerender(<View files={added} wrap />);
    await expectSame(seen);
  });

  test.each([true, false])('with two sides and with one column, at rest: %s', async (isResting) => {
    await page.viewport(1300, 700);
    const screen = await render(<View files={both} variant="sheet" />);
    await rest();
    await scrollTo(6000);
    if (isResting) await rest();
    let seen = reads();
    await screen.rerender(<View files={both} variant="sheet" sideBySide />);
    await expectSame(seen);
    expect(document.querySelector('[data-nd-half]')).not.toBeNull();
    seen = reads();
    await screen.rerender(<View files={both} variant="sheet" />);
    await expectSame(seen);
  });
});

describe('the application goes, and the box around the view shows again', () => {
  const ways: [name: string, go: (control: CodeFilesControl | null) => void, isThere: () => void][] = [
    [
      'a file far away',
      (control) => control?.goTo('src/f80.ts'),
      () => expect(topOf(headOf('src/f80.ts'))).toBeCloseTo(0, 0),
    ],
    [
      'a file in the page',
      (control) => control?.goTo('src/f41.ts'),
      () => expect(topOf(headOf('src/f41.ts'))).toBeCloseTo(0, 0),
    ],
    [
      'a line in the page',
      (control) => control?.goTo('src/f40.ts', 60),
      () => expect(topOf(document.querySelector('[data-nd-goal]') ?? undefined)).toBeGreaterThan(100),
    ],
    [
      'the next change',
      (control) => control?.nextChange(),
      () => {
        expect(goals()[0]).toBe('f40 line 14');
        expect(inView(document.querySelector('[data-nd-goal]'))).toBe(true);
      },
    ],
  ];
  const cases = ways.flatMap(([name, go, isThere]) =>
    ['hidden', 'just shown'].map((when) => ({ name, go, isThere, when })),
  );
  test.each(cases)('to $name: $when', async ({ go, isThere, when }) => {
    const control = createRef<CodeFilesControl>();
    await render(<View control={control} />);
    await rest();
    control.current?.goTo('src/f40.ts');
    control.current?.nextChange();
    await rest();
    expect(goals()[0]).toBe('f40 line 4');
    boxAround().style.display = 'none';
    await rest();
    if (when === 'hidden') go(control.current);
    // A press comes between two frames. In the next one, the browser did not tell the view yet that it has a size again.
    await new Promise((done) => {
      setTimeout(done);
    });
    boxAround().style.removeProperty('display');
    await frames(1);
    if (when !== 'hidden') go(control.current);
    await rest();
    isThere();
    expect(isFull()).toBe(true);
  });
});

describe('a search', () => {
  test('finds in all files, also in a folded one, and goes to each place', async () => {
    const control = createRef<CodeFilesControl>();
    const files = many.map((file, at) => (at === 70 ? { ...file, viewed: true } : file));
    await render(<View files={files} control={control} wrap={false} />);
    await rest();
    expect(control.current?.find('LINE 9 end')).toEqual({ at: 1, count: 95 });
    await frames();
    expect(marksOf('current')).toEqual(['line 9 end']);
    expect(control.current?.find('f70 line 3 end')).toEqual({ at: 1, count: 1 });
    await frames();
    expect(topOf(rowOf('f70 line 3'))).toBeGreaterThan(41);
    // One line has many of them, and the last ones are at the side.
    control.current?.find('many words');
    const { count = 0 } = control.current?.find('many words', -1) ?? {};
    expect(count).toBeGreaterThan(1000);
    await frames();
    const [mark] = [...(CSS.highlights.get('nd-code-current') ?? [])];
    const place = mark instanceof Range ? mark.getBoundingClientRect() : new DOMRect();
    expect(place.width).toBeGreaterThan(10);
    expect(place.left).toBeGreaterThan(view().getBoundingClientRect().left + 100);
    expect(place.right).toBeLessThan(view().getBoundingClientRect().right);
    expect(marksOf('found').length).toBeGreaterThan(5);
    expect(control.current?.find('nothing like this')).toEqual({ at: 0, count: 0 });
    await frames();
    expect([...marksOf('found'), ...marksOf('current')]).toEqual([]);
    control.current?.find('line 3');
    expect(control.current?.find('')).toEqual({ at: 0, count: 0 });
    await frames();
    expect(marksOf('current')).toEqual([]);
  });

  test('starts at the place of the reader, and goes around', async () => {
    const control = createRef<CodeFilesControl>();
    await render(<View files={two} control={control} />);
    control.current?.goTo('src/two.ts');
    await rest();
    expect(control.current?.find('line 2 end')).toEqual({ at: 2, count: 2 });
    expect(control.current?.find('line 2 end', 1)).toEqual({ at: 1, count: 2 });
    expect(control.current?.find('line 2 end', -1)).toEqual({ at: 2, count: 2 });
  });

  test('has elements in a browser without highlights', async () => {
    vi.stubGlobal('Highlight', undefined);
    const control = createRef<CodeFilesControl>();
    await render(<View files={two} control={control} colors={({ text }) => [{ text, kind: 'keyword' }]} />);
    control.current?.find('line 7');
    await rest();
    const marks = [...document.querySelectorAll('mark')];
    // The second file is not in the page.
    expect(marks.map(({ textContent }) => textContent)).toEqual(['line 7']);
    expect(marks[0]?.hasAttribute('data-nd-current')).toBe(true);
    expect(textOf(rowOf('one line 7'))).toBe('one line 7 end');
    await expectNoFaults();
    vi.unstubAllGlobals();
  });
});

const findKeys = (): Promise<void> => userEvent.keyboard('{Control>}f{/Control}');
const findBar = (): DOMRect => find('search').getBoundingClientRect();
/** The present hit is not below the bar. */
const isHitFree = (): boolean => {
  const [hit] = [...(CSS.highlights.get('nd-code-current') ?? [])];
  if (!(hit instanceof Range)) return false;
  const [one, other] = [hit.getBoundingClientRect(), findBar()];
  return (
    one.top >= other.bottom || one.bottom <= other.top || one.left >= other.right || one.right <= other.left
  );
};

const hits = (): string => find('.nd-find-bar-count').textContent;

test('a search asks for the lines of the files that wait, some at a time, and finds in them', async () => {
  const names = Array.from({ length: 50 }, (_, at) => `f${String(at)}`);
  const ask = vi.fn<(path: string) => void>();
  const control = createRef<CodeFilesControl>();
  const show = (read: ReadonlySet<string>): ReactElement => (
    <View
      files={names.map((name): CodeFile =>
        read.has(`src/${name}.ts`) ? fileOf(name, 10) : { path: `src/${name}.ts`, state: 'waiting' },
      )}
      control={control}
      onNeedLines={ask}
    />
  );
  const paths = (): Set<string> => new Set(ask.mock.calls.map(([path]) => path));
  const screen = await render(show(new Set()));
  await rest();
  const before = paths().size;
  expect(before).toBeLessThan(20);
  control.current?.openFind();
  await rest();
  // Without a text, nobody looks for something.
  expect(paths().size).toBe(before);
  await userEvent.keyboard('f45 line 3 ');
  await rest();
  expect(paths().size).toBe(20);
  expect(hits()).toBe('Searching');
  await screen.rerender(show(paths()));
  await rest();
  expect(paths().size).toBe(40);
  await screen.rerender(show(paths()));
  await rest();
  expect(paths().size).toBe(50);
  expect(ask).toHaveBeenCalledTimes(50);
  await screen.rerender(show(paths()));
  await rest();
  expect(hits()).toBe('1 of 1');
  expect(inView(rowOf('f45 line 3') ?? null)).toBe(true);
  await expect.element(page.getByRole('textbox')).toHaveFocus();
});

test('a search says that a file did not load', async () => {
  const control = createRef<CodeFilesControl>();
  await render(<View files={[...two, { path: 'src/lost.ts', state: 'failed' }]} control={control} />);
  await rest();
  control.current?.openFind();
  await userEvent.keyboard('two line 3 ');
  expect(hits()).toBe('1 of 1+');
  await userEvent.keyboard('nobody has this');
  expect(hits()).toBe('Not all loaded');
  await expectNoFaults();
});

describe('the bar of the search', () => {
  const field = page.getByRole('textbox', { name: 'Find in these files' });

  test('opens from the application, shows the place, and gives the focus back', async () => {
    const control = createRef<CodeFilesControl>();
    await render(<View files={two} control={control} variant="sheet" />);
    await rest();
    fold('src/one.ts').focus();
    const seen = topOf(firstLine());
    control.current?.openFind();
    await expect.element(field).toHaveFocus();
    expect(topOf(firstLine())).toBeCloseTo(seen, 0);
    // It has a line of its own, and the head stays below it.
    expect(topOf(find('search'))).toBe(0);
    expect(findBar().width).toBe(view().clientWidth);
    expect(topOf(headOf('src/one.ts'))).toBeCloseTo(findBar().height, 0);
    await userEvent.keyboard('line 4');
    await expect.element(page.getByText('1 of 22', { exact: true })).toBeVisible();
    await userEvent.keyboard('{Enter}{Enter}');
    await expect.element(page.getByText('3 of 22', { exact: true })).toBeVisible();
    await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
    await expect.element(page.getByText('2 of 22', { exact: true })).toBeVisible();
    await expectNoFaults();
    await scrollTo(1500);
    expect(topOf(find('search'))).toBe(0);
    const [text, place] = [textOf(firstLine()), topOf(firstLine())];
    await userEvent.keyboard('?');
    await expect.element(page.getByText('No result')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(field).not.toBeInTheDocument();
    expect(document.activeElement).toBe(fold('src/one.ts'));
    expect(topOf(rowOf(text.replace(/ end.*/, '')))).toBeCloseTo(place, 0);
    control.current?.openFind();
    expect(topOf(rowOf(text.replace(/ end.*/, '')))).toBeCloseTo(place, 0);
    // A jump and the keyboard know the line too.
    control.current?.goTo('src/two.ts');
    await rest();
    expect(topOf(headOf('src/two.ts'))).toBeCloseTo(findBar().height, 0);
  });

  test('goes back to the place of the reader when a longer word has no result', async () => {
    const control = createRef<CodeFilesControl>();
    await render(<View files={many} control={control} />);
    await rest();
    await scrollTo(3000);
    await rest();
    control.current?.openFind();
    await expect.element(field).toHaveFocus();
    const text = textOf(firstLine()).replace(/ end.*/, '');
    const place = topOf(firstLine());
    const isBack = (): boolean => Math.abs(topOf(rowOf(text)) - place) < 2;
    // The first letters are in a file that is far away.
    await userEvent.keyboard('f80 line');
    await rest();
    expect(isBack()).toBe(false);
    await userEvent.keyboard('?');
    await expect.element(page.getByText('No result')).toBeVisible();
    await rest();
    expect(isBack()).toBe(true);
    await userEvent.keyboard('{Backspace}');
    await rest();
    expect(isBack()).toBe(false);
    await userEvent.keyboard('?');
    await rest();
    await userEvent.keyboard('{Escape}');
    await rest();
    expect(isBack()).toBe(true);
    // With a result, the view stays at it.
    control.current?.openFind();
    await userEvent.keyboard('f80 line 7');
    await rest();
    await userEvent.keyboard('{Escape}');
    await rest();
    expect(inView(rowOf('f80 line 7') ?? null)).toBe(true);
  });

  test('has the keys of the browser only if the application says so, and only for a focus in the view', async () => {
    const taken: boolean[] = [];
    const last = (event: KeyboardEvent): void => {
      if (event.key === 'f') taken.push(event.defaultPrevented);
      event.preventDefault();
    };
    document.addEventListener('keydown', last);
    const screen = await render(<View files={two} />);
    await rest();
    view().focus();
    await findKeys();
    await screen.rerender(<View files={two} search="keys" />);
    view().blur();
    await findKeys();
    view().focus();
    await findKeys();
    await expect.element(field).toHaveFocus();
    // A second press is for the browser.
    await findKeys();
    expect(taken).toEqual([false, false, true, false]);
    document.removeEventListener('keydown', last);
  });

  test('never covers a hit, also in the first line of a list that cannot scroll', async () => {
    const control = createRef<CodeFilesControl>();
    const text = `${'x'.repeat(100)} here`;
    const files: CodeFile[] = [
      { path: 'a.ts', code: Array.from({ length: 200 }, (_, at) => (at < 80 && at % 2 === 0 ? text : 'y')) },
    ];
    const screen = await render(<View files={files} control={control} wrap />);
    await rest();
    control.current?.openFind();
    await userEvent.keyboard('here');
    for (let at = 0; at < 12; at += 1) {
      await frames(2);
      expect(isHitFree(), String(at)).toBe(true);
      await userEvent.keyboard('{Enter}');
    }
    await userEvent.keyboard('{Escape}');
    // The files change: the count is true, and the place stays.
    control.current?.openFind();
    await expect.element(page.getByText(/ of 40$/)).toBeVisible();
    await screen.rerender(<View files={[...files, { path: 'b.ts', code: text }]} control={control} wrap />);
    await expect.element(page.getByText(/ of 41$/)).toBeVisible();
  });

  test('has the complete width on a phone', async () => {
    await page.viewport(340, 700);
    const control = createRef<CodeFilesControl>();
    await render(<View files={two} control={control} />);
    await rest();
    control.current?.openFind();
    await expect.element(field).toBeVisible();
    expect(findBar().width).toBeGreaterThanOrEqual(view().clientWidth - 32);
    expect(findBar().right).toBeLessThanOrEqual(340);
  });
});

describe('the colors', () => {
  test('come at rest, and only for what a person sees', async () => {
    const ask = vi.fn(({ text }: { text: string }) => [
      { text: text.slice(0, 4), kind: 'keyword' as const },
      { text: text.slice(4) },
    ]);
    await render(<View colors={ask} />);
    await rest();
    await expect.poll(colored).toBeGreaterThan(20);
    expect(ask.mock.calls.length).toBeLessThan(260);
    // No color comes while the page moves.
    const before = ask.mock.calls.length;
    for (let at = 0; at < 10; at += 1) {
      view().scrollTop += 700;
      await frames(1);
    }
    expect(ask.mock.calls.length).toBe(before);
    await expect
      .poll(
        () => rowOf(textOf(firstLine()).split(' end')[0] ?? '')?.querySelector('[data-kind]')?.textContent,
      )
      .toBeTruthy();
    expect(colored()).toBeLessThan(400);
  });

  test('can be the HTML of a highlighter, and a wrong text changes no line', async () => {
    const code = ['const a = 1;', 'b < c', 'plain'];
    const html = ['<span class="hljs-keyword">const</span> a = 1;', 'b &lt; c', '<b>other</b>'];
    const files = [{ path: 'a.ts', code }];
    const screen = await render(<View files={files} colors={({ line }) => html[line - 1]} />);
    await expect.poll(() => document.querySelector('[data-kind="keyword"]')?.textContent).toBe('const');
    expect(rows().map(textOf)).toEqual(code);
    expect(document.querySelector('.nd-listing b')).toBeNull();
    await screen.rerender(<View files={files} colors={() => [{ text: 'other', kind: 'keyword' }]} />);
    await rest();
    expect(rows().map(textOf)).toEqual(code);
  });
});

describe('a copy', () => {
  test('has only the code, over files and over what is not in the page', async () => {
    await render(<View wrap />);
    await rest();
    const start = rowOf('f0 line 2');
    select(start, rowOf('f0 line 4'));
    expect(copyOf()).toBe(codeOf('f0', 2, 4).join('\n'));
    const anchor = start?.querySelector('.nd-listing-text')?.firstChild;
    await scrollTo(9000);
    await rest();
    const end = rows().find((row) => topOf(row) > 300 && !row.closest('[data-nd-away]'));
    const text = end?.querySelector('.nd-listing-text');
    if (!anchor || !text) throw new Error('No line');
    // The start of the selection is far away, and it stays in the page.
    document.getSelection()?.setBaseAndExtent(anchor, 0, text, text.childNodes.length);
    const copied = copyOf()?.split('\n') ?? [];
    expect(copied[0]).toBe(codeOf('f0', 2, 2)[0]);
    expect(copied.at(-1)).toBe(textOf(end));
    expect(copied.length).toBeGreaterThan(200);
    expect(copied.some((line) => line.includes('()') || line.startsWith('src/'))).toBe(false);
  });

  test('Ctrl+A takes the complete file', async () => {
    await render(<View files={[fileOf('one', 200), fileOf('two', 60)]} />);
    await rest();
    view().focus();
    await userEvent.keyboard('{ControlOrMeta>}a{/ControlOrMeta}');
    await frames();
    expect(copyOf()).toBe(codeOf('one', 1, 200).join('\n'));
    await rest();
    expect(copyOf()).toBe(codeOf('one', 1, 200).join('\n'));
  });
});

const barOf = (name: string): HTMLElement | undefined =>
  [...document.querySelectorAll<HTMLElement>('.nd-listing-bar')].find((bar) =>
    bar.textContent.includes(`${name}()`),
  );

const revertedLine = (): HTMLElement => find('[data-nd-reverted]');

describe('a part that a person takes back', () => {
  const hunks = Array.from({ length: 12 }, (_, at) => hunkOf(`p${String(at)}`, 9, 1 + at * 40));
  function Reverts({ onUndo }: { onUndo?: () => void }): ReactElement {
    const [reverted, setReverted] = useState<readonly CodeReverted[]>([]);
    return (
      <View
        files={[
          {
            path: 'src/one.ts',
            hunks: hunks.filter(({ oldStart }) => !reverted.some(({ line }) => line === oldStart)),
          },
          fileOf('two', 60),
        ]}
        reverted={reverted}
        onUndoRevert={(part) => {
          onUndo?.();
          setReverted(reverted.filter(({ id }) => id !== part.id));
        }}
        hunkActions={({ oldStart }) => [
          {
            label: 'Revert',
            onClick: () =>
              setReverted([
                ...reverted,
                { id: String(oldStart), path: 'src/one.ts', line: oldStart, added: 2, removed: 1 },
              ]),
          },
        ]}
      />
    );
  }
  test('leaves a line of 32 px there, and nothing above it moves', async () => {
    const undone = vi.fn();
    await render(<Reverts onUndo={undone} />);
    await rest();
    await scrollTo(150);
    await rest();
    const [bar, above] = [barOf('p1'), rowOf('p0 line 9')];
    const [place, before] = [topOf(bar), topOf(above)];
    const press = bar?.querySelector('button');
    press?.focus();
    press?.click();
    await rest();
    expect(topOf(revertedLine())).toBeCloseTo(place, 0);
    expect(topOf(rowOf('p0 line 9'))).toBeCloseTo(before, 0);
    expect(revertedLine().offsetHeight).toBe(32);
    expect(revertedLine().textContent).toBe('You reverted this partUndo');
    expect(find('.nd-listing-sum', revertedLine()).getAttribute('aria-label')).toBe('2 added, 1 removed');
    // The button that was pressed is gone, and the way back has the focus.
    const back = page.getByRole('button', { name: 'Undo' });
    await expect.element(back).toHaveFocus();
    await expect.element(back).toHaveAccessibleDescription('You reverted this part');
    await expectNoFaults();
    await userEvent.keyboard('{Enter}');
    expect(undone).toHaveBeenCalledOnce();
    await rest();
    expect(topOf(barOf('p1'))).toBeCloseTo(place, 0);
    expect(document.activeElement).toBe(barOf('p1')?.querySelector('button'));
  });

  test('that starts above the view does not move the line of the reader', async () => {
    const screen = await render(<View files={[{ path: 'src/one.ts', hunks }]} />);
    await rest();
    await scrollTo(1200);
    await rest();
    const seen = firstLine();
    const [text, top] = [textOf(seen), topOf(seen)];
    const part = { id: 'a', path: 'src/one.ts', line: 1, added: 2, removed: 1 };
    await screen.rerender(<View files={[{ path: 'src/one.ts', hunks: hunks.slice(1) }]} reverted={[part]} />);
    await rest();
    expect(textOf(firstLine())).toBe(text);
    expect(topOf(firstLine())).toBeCloseTo(top, 0);
  });
});

const backLine = (): HTMLElement => find('.nd-listing-head[data-nd-back]');

describe('a file that a person takes back', () => {
  const files = [fileOf('one', 60), fileOf('two', 60), fileOf('three', 60)];
  function Backs({ by, shared = false }: { by: 'hunk' | 'menu'; shared?: boolean }): ReactElement {
    const [reverted, setReverted] = useState<readonly CodeReverted[]>([]);
    const menu = useMenu();
    const left = files.filter(({ path }) => !reverted.some((each) => each.path === path));
    const revert = (path: string): void =>
      setReverted([...reverted, { id: path, path, added: 12, removed: 6 }]);
    const itemsOf = (path: string): ReactElement[] => [
      <MenuItem key="revert" onClick={() => revert(path)}>
        Revert the file
      </MenuItem>,
    ];
    const actionsOf = ({ path }: CodeFile): ReactElement =>
      shared ? (
        <Button {...menu.button(path)}>Actions</Button>
      ) : (
        <Menu trigger={<Button>Actions</Button>}>{itemsOf(path)}</Menu>
      );
    return (
      <>
        <View
          files={left}
          variant="sheet"
          reverted={reverted}
          onUndoRevert={({ id }) => setReverted(reverted.filter((each) => each.id !== id))}
          hunkActions={
            by === 'hunk' ? (_, { path }) => [{ label: 'Revert', onClick: () => revert(path) }] : undefined
          }
          aside={by === 'hunk' ? undefined : actionsOf}
        />
        {shared ? <SharedMenu menu={menu}>{itemsOf}</SharedMenu> : null}
      </>
    );
  }
  test.each(['a button', 'a menu of the head', 'one menu for all heads'])(
    'keeps its place as one line, and the focus goes to Undo and back to the head: %s',
    async (way) => {
      await render(<Backs by={way === 'a button' ? 'hunk' : 'menu'} shared={way.startsWith('one')} />);
      await rest();
      const name = way === 'a button' ? 'Revert' : 'Actions';
      const button = page.getByRole('button', { name, exact: true }).first();
      button.element().scrollIntoView({ block: 'nearest' });
      const place = topOf(headOf('src/one.ts'));
      await button.click();
      if (way !== 'a button') await page.getByRole('menuitem', { name: 'Revert the file' }).click();
      const undoButton = page.getByRole('button', { name: 'Undo' });
      await expect.element(undoButton).toHaveFocus();
      await rest();
      await expect.element(undoButton).toHaveFocus();
      await expect.element(undoButton).toHaveAccessibleDescription('You reverted this file');
      expect(topOf(backLine())).toBeCloseTo(place, 0);
      expect(backLine().offsetHeight).toBe(32);
      expect(backLine().closest('[data-nd-file]')?.getAttribute('data-nd-file')).toBe('src/one.ts');
      expect(rowOf('one line 1')).toBeUndefined();
      await expectNoFaults();
      await userEvent.keyboard('{ArrowDown}');
      expect(present()).toBe('src/two.ts');
      await userEvent.keyboard('{ArrowUp}{Enter}');
      await expect.poll(() => document.activeElement).toBe(fold('src/one.ts'));
      await rest();
      expect(topOf(headOf('src/one.ts'))).toBeCloseTo(place, 0);
      expect(rowOf('one line 1')).toBeDefined();
      expect(document.querySelector('[data-nd-back]')).toBeNull();
    },
  );

  test('comes into view with the focus also at a different place of the list', async () => {
    const own = [...files, fileOf('four', 60), fileOf('five', 60)];
    const back: CodeReverted = { id: 'a', path: 'src/one.ts', added: 12, removed: 6 };
    const undone = vi.fn();
    const show = (list: readonly CodeFile[], reverted: readonly CodeReverted[]): ReactElement => (
      <View files={list} reverted={reverted} onUndoRevert={undone} />
    );
    const screen = await render(show(own.slice(1), [back]));
    await rest();
    find('button', backLine()).focus();
    await userEvent.keyboard('{Enter}');
    expect(undone).toHaveBeenCalledOnce();
    await screen.rerender(show([...own.slice(1), fileOf('one', 60)], []));
    await expect
      .poll(() => document.activeElement?.closest('[data-nd-file]')?.getAttribute('data-nd-file'))
      .toBe('src/one.ts');
    expect(inView(headOf('src/one.ts'))).toBe(true);
  });

  test('does not fold, and does not take the focus of a person who is at a different place', async () => {
    const back: CodeReverted = { id: 'a', path: 'src/two.ts', after: 'src/one.ts', added: 12, removed: 6 };
    const screen = await render(<View files={files} />);
    await rest();
    await screen.rerender(<View files={files.filter(({ path }) => path !== back.path)} reverted={[back]} />);
    await rest();
    expect(document.activeElement).toBe(document.body);
    fold('src/one.ts').click();
    await rest();
    backLine().click();
    expect(document.activeElement).toBe(fold('src/one.ts'));
    expect(backLine().offsetHeight).toBeGreaterThan(0);
  });
});

describe('a file that changes', () => {
  test('draws only its own lines, and the first line in view stays', async () => {
    const files = [fileOf('zero', 200), fileOf('one', 200), fileOf('two', 60)];
    const control = createRef<CodeFilesControl>();
    const screen = await render(<View files={files} control={control} />);
    control.current?.goTo('src/one.ts', 100);
    await rest();
    const line = firstLine();
    const [name, top] = [textOf(line), topOf(line)];
    const others = rows();
    const changed = (extra: number): CodeFile => {
      const hunk = hunkOf('one', 200);
      const more = Array.from({ length: extra }, (_, at): DiffLine => ({
        kind: 'added',
        text: `new ${String(at)}`,
      }));
      return {
        path: 'src/one.ts',
        hunks: [{ ...hunk, lines: [...hunk.lines.slice(0, 5), ...more, ...hunk.lines.slice(5)] }],
      };
    };
    // New lines above the reader, in the same file
    await screen.rerender(
      <View files={files.map((file, at) => (at === 1 ? changed(7) : file))} control={control} />,
    );
    await frames();
    expect(textOf(firstLine())).toBe(name);
    expect(topOf(firstLine())).toBeCloseTo(top, 0);
    // Most of the lines on the screen are still the same elements.
    expect(others.filter((row) => row.isConnected).length).toBeGreaterThan(others.length / 2);
    // A different file above it
    const [first] = files;
    await screen.rerender(
      <View
        files={[{ path: 'src/zero.ts', hunks: [hunkOf('zero', 30)] }, changed(7), ...files.slice(2)]}
        control={control}
      />,
    );
    await frames();
    expect(first).toBeDefined();
    expect(textOf(firstLine())).toBe(name);
    expect(topOf(firstLine())).toBeCloseTo(top, 0);
  });

  test('more lines before a hunk come above it, and the hunk stays', async () => {
    const all = codeOf('one', 1, 200);
    function More(): ReactElement {
      const [hunks, setHunks] = useState<readonly DiffHunk[]>([
        {
          oldStart: 101,
          newStart: 101,
          lines: all.slice(100, 160).map((text) => ({ kind: 'context', text })),
        },
      ]);
      return (
        <View
          files={[fileOf('zero', 100), { path: 'src/one.ts', hunks }]}
          onMoreLines={(_, from, to) => setHunks(withMoreLines(hunks, from, all.slice(from - 1, to)))}
        />
      );
    }
    await render(<More />);
    await scrollTo(2150);
    await rest();
    const top = topOf(rowOf('one line 101'));
    await page.getByRole('button', { name: 'Show 20 more lines' }).click();
    await frames();
    expect(rowOf('one line 100')).toBeDefined();
    await expect.element(page.getByText('80 unchanged lines')).toBeInTheDocument();
    expect(Number.isNaN(top)).toBe(false);
  });
});

describe('lines that are gone', () => {
  const file: CodeFile = {
    path: 'src/a.ts',
    code: Array.from({ length: 60 }, (_, at) => `line ${String(at + 1)} end`),
    gone: [
      { before: 12, lines: ['old 1', 'old 2', 'old 3'] },
      { before: 61, lines: ['last'] },
    ],
  };
  test('have a button at their place, and a press shows them there', async () => {
    const change = vi.fn<(isOpen: boolean, path: string, before: number) => void>();
    const screen = await render(<View files={[file]} onGoneOpenChange={change} memory="gone" />);
    await rest();
    const button = page.getByRole('button', { name: '3 lines removed here' });
    const own = button.element();
    const [before, top] = [topOf(rowOf('line 12')), topOf(own)];
    expect(getComputedStyle(own, '::before').content).toBe('"−3"');
    // The button lies on its line, at the end.
    expect(top - before).toBeGreaterThanOrEqual(0);
    expect(top - before).toBeLessThan(8);
    await button.click();
    expect(change.mock.calls).toEqual([[true, 'src/a.ts', 12]]);
    expect(
      [...document.querySelectorAll('.nd-listing-gone .nd-listing-text')].map((each) => each.textContent),
    ).toEqual(['old 1', 'old 2', 'old 3']);
    expect(topOf(rowOf('line 12'))).toBeCloseTo(before + 66, 0);
    expect(topOf(own)).toBeCloseTo(top, 0);
    // They are not in a copy.
    select(rowOf('line 11'), rowOf('line 12'));
    expect(copyOf()).toBe('line 11 end\nline 12 end');
    document.getSelection()?.removeAllRanges();
    await expectNoFaults();
    await button.click();
    expect(topOf(rowOf('line 12'))).toBeCloseTo(before, 0);
    expect(change.mock.lastCall).toEqual([false, 'src/a.ts', 12]);
    // The next visit has the same lines open.
    await button.click();
    await screen.unmount();
    await render(<View files={[file]} memory="gone" />);
    await rest();
    await expect.element(button).toHaveAttribute('aria-expanded', 'true');
    expect(goneRows()).toHaveLength(3);
  });
});

test('a file without lines says why, and a button asks for them', async () => {
  const ask = vi.fn<(path: string) => void>();
  const files: CodeFile[] = [
    { path: 'large.ts', state: 'large' },
    { path: 'empty.ts', code: '' },
    { path: 'binary.png', state: 'binary' },
    { path: 'part.ts', code: ['a'], state: 'cut' },
  ];
  await render(<View files={files} onNeedLines={ask} />);
  await expect.element(page.getByText('This file is empty.')).toBeVisible();
  await expect.element(page.getByText('This file is too large. Only its first part is here.')).toBeVisible();
  await page.getByRole('button', { name: 'Show the lines' }).click();
  expect(ask.mock.calls).toEqual([['large.ts']]);
  await expectNoFaults();
});

test('the small form is as high as its lines: 400, and then all', async () => {
  const code = Array.from({ length: 500 }, (_, at) => `line ${String(at + 1)} end`);
  await render(<CodeFiles label="Changes" size="small" files={[{ path: 'a.ts', code }]} />);
  await rest();
  expect(rows()).toHaveLength(400);
  expect(view().scrollHeight).toBe(view().clientHeight);
  expect(document.querySelector('.nd-listing-fold')).toBeNull();
  await page.getByRole('button', { name: 'Show all 500 lines' }).click();
  expect(rows()).toHaveLength(500);
  await expect.element(page.getByRole('button', { name: /Show all/ })).not.toBeInTheDocument();
});

test('a screen reader gets lists with names, and the words of the language', async () => {
  await render(
    <Translation words={{ diffAddedLine: 'neu', diffRemovedLine: '"weg"' }}>
      <View files={two} />
    </Translation>,
  );
  await expect.element(page.getByRole('group', { name: 'Changes' })).toBeVisible();
  await expect.element(page.getByRole('group', { name: 'src/one.ts' })).toBeVisible();
  const list = page.getByRole('list', { name: 'Lines' }).first().element();
  // A slice has no role, so each line is an item of the list.
  expect([...list.children].every((part) => part.matches('.nd-listing-slice, [role="listitem"]'))).toBe(true);
  const style = getComputedStyle(view());
  expect(style.getPropertyValue('--nd-listing-added')).toBe('"neu"');
  expect(style.getPropertyValue('--nd-listing-removed')).toBe('"\\"weg\\""');
});

test('the HTML of a server has no style, and the browser takes it without a change', async () => {
  const file = (
    <StrictMode>
      <View start={{ path: 'src/f3.ts' }} />
    </StrictMode>
  );
  const sent = renderToString(file);
  expect(sent).not.toMatch(/\sstyle=/);
  const host = document.body.appendChild(document.createElement('div'));
  host.append(...new DOMParser().parseFromString(sent, 'text/html').body.children);
  const fault = vi.spyOn(console, 'error');
  const root = hydrateRoot(host, file);
  await rest();
  expect(fault).not.toHaveBeenCalled();
  expect(topOf(headOf('src/f3.ts'))).toBeCloseTo(0, 0);
  expect(isFull()).toBe(true);
  root.unmount();
  host.remove();
});

test.each([
  ['paper', 'light', 'ltr'],
  ['paper', 'dark', 'rtl'],
  ['transit', 'light', 'rtl'],
  ['transit', 'dark', 'ltr'],
])('has no fault for a screen reader: %s, %s, %s', async (look, scheme, dir) => {
  setLook(look, scheme);
  document.documentElement.dir = dir;
  for (const width of [1000, 360]) {
    await page.viewport(width, 700);
    const screen = await render(<Remarks files={many.slice(0, 8)} />);
    await rest();
    sideOf('f0 line 2').click();
    await rest();
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
    await expectNoFaults();
    await screen.unmount();
  }
});

const changeBars = (): string[] =>
  [...document.querySelectorAll('.nd-listing-bar .nd-listing-range')].map((bar) => bar.textContent);
const changeAt = (index: number): HTMLElement => find(`[data-nd-change="${String(index)}"]`);
const goneRows = (): (string | null)[][] =>
  [...document.querySelectorAll('.nd-listing-gone .nd-listing-line')].map((row) => [
    find('.nd-listing-side', row).getAttribute('data-nd-old'),
    textOf(row),
  ]);
/** Where the letters of an element start. */
const startOf = (element: Element): number => {
  const range = document.createRange();
  range.selectNodeContents(element);
  return range.getBoundingClientRect().left;
};

/** A complete file whose first change a person can take back. */
function FileReverts(): ReactElement {
  const [reverted, setReverted] = useState<readonly CodeReverted[]>([]);
  const lines = Array.from({ length: 60 }, (_, at) => `line ${String(at + 1)} end`);
  const isBack = reverted.length > 0;
  const file: CodeFile = {
    path: 'src/a.ts',
    code: isBack ? lines.toSpliced(3, 2, 'old 4 end', 'old 5 end', 'old 6 end') : lines,
    addedLines: isBack ? [] : [[4, 5]],
    gone: [
      ...(isBack ? [] : [{ before: 4, lines: ['old 4 end', 'old 5 end', 'old 6 end'] }]),
      { before: isBack ? 11 : 10, lines: ['x', 'y'] },
    ],
  };
  return (
    <View
      files={[file]}
      defaultGoneOpen
      reverted={reverted}
      onUndoRevert={() => setReverted([])}
      hunkActions={({ oldStart }) => [
        {
          label: 'Revert',
          onClick: () => setReverted([{ id: 'a', path: 'src/a.ts', line: oldStart, added: 2, removed: 3 }]),
        },
      ]}
    />
  );
}

describe('the changes of a complete file', () => {
  /**
   * 5,000 lines with 200 changes. Of each 25 lines, the tenth one is new. Each third change, and the last one at the end of the
   * file, only takes lines away.
   */
  const large: CodeFile = {
    path: 'src/a.ts',
    code: Array.from({ length: 5000 }, (_, at) => `line ${String(at + 1)} end`),
    addedLines: Array.from({ length: 200 }, (_, at) => at * 25 + 10).filter(
      (__, at) => at % 3 !== 2 && at < 199,
    ),
    gone: Array.from({ length: 200 }, (_, at) => ({
      before: at === 199 ? 5001 : at * 25 + 10,
      lines: [`old ${String(at + 1)} a`, `old ${String(at + 1)} b`],
    })),
  };
  const small: CodeFile = {
    path: 'src/a.ts',
    code: Array.from({ length: 20 }, (_, at) => `line ${String(at + 1)} end`),
    addedLines: [[4, 5]],
    gone: [
      { before: 4, lines: ['old 4', 'old 5', 'old 6'] },
      { before: 21, lines: ['old 22'] },
    ],
  };

  test('have a bar with the buttons, and the old lines below it from the start', async () => {
    const press = vi.fn<(hunk: DiffHunk) => void>();
    const change = vi.fn();
    await render(
      <View
        files={[small]}
        variant="sheet"
        defaultGoneOpen
        onGoneOpenChange={change}
        hunkActions={(hunk) => [{ label: 'Revert', onClick: () => press(hunk) }]}
      />,
    );
    await rest();
    expect(changeBars()).toEqual(['Change 1 of 2', 'Change 2 of 2']);
    expect(goneRows()).toEqual([
      ['4', 'old 4'],
      ['5', 'old 5'],
      ['6', 'old 6'],
      ['22', 'old 22'],
    ]);
    // The bar, the old lines, and then the new ones, without a space between them.
    expect(topOf(find('.nd-listing-gone'))).toBeCloseTo(topOf(changeAt(0)) + 28, 0);
    expect(topOf(rowOf('line 4'))).toBeCloseTo(topOf(changeAt(0)) + 28 + 66, 0);
    expect(getComputedStyle(find('.nd-listing-gone .nd-listing-side'), '::after').content).toBe('"4"');
    // The words start where the code starts.
    const code = find('.nd-listing-text', rowOf('line 1'));
    expect(startOf(find('.nd-listing-range', changeAt(0)))).toBeCloseTo(startOf(code), 0);
    await expect
      .element(page.getByRole('button', { name: 'Revert' }).nth(1))
      .toHaveAccessibleDescription('Change 2 of 2');
    find('button', changeAt(1)).click();
    expect(press.mock.calls).toEqual([
      [{ oldStart: 22, newStart: 21, lines: [{ kind: 'removed', text: 'old 22' }] }],
    ]);
    await expectNoFaults();
    const button = page.getByRole('button', { name: '3 lines removed here' });
    await button.click();
    expect(goneRows()).toEqual([['22', 'old 22']]);
    await button.click();
    expect(change.mock.calls).toEqual([
      [false, 'src/a.ts', 4],
      [true, 'src/a.ts', 4],
    ]);
  });

  test('can have bars without buttons', async () => {
    await render(<View files={[small]} variant="sheet" hunkBars />);
    await rest();
    expect(changeBars()).toEqual(['Change 1 of 2', 'Change 2 of 2']);
    expect(document.querySelector('.nd-listing-bar button')).toBeNull();
  });

  test('are the next change, also one without a new line, and the last one at the end of the file', async () => {
    const control = createRef<CodeFilesControl>();
    const screen = await render(
      <View files={[large]} control={control} defaultGoneOpen hunkActions={() => undo()} wrap={false} />,
    );
    await rest();
    // A page of 200 changes has only what is near the view.
    expect(document.querySelectorAll('.nd-listing-bar').length).toBeLessThan(12);
    expect(view().querySelectorAll('*').length).toBeLessThan(900);
    for (const index of [0, 1, 2, 3]) {
      expect(control.current?.nextChange()).toBe(true);
      await rest();
      expect(inView(changeAt(index))).toBe(true);
      expect(topOf(changeAt(index))).toBeGreaterThan(39);
      expect(goals()).toEqual(index === 2 ? [] : [`line ${String(index * 25 + 10)}`]);
    }
    expect(control.current?.nextChange(-1)).toBe(true);
    expect(control.current?.nextChange(-1)).toBe(true);
    expect(goals()).toEqual(['line 35']);
    control.current?.goTo('src/a.ts', 4990);
    await rest();
    expect(control.current?.nextChange()).toBe(true);
    await rest();
    expect(inView(changeAt(199))).toBe(true);
    expect(
      textOf(document.querySelector('.nd-listing-gone[data-nd-last] .nd-listing-line') ?? undefined),
    ).toBe('old 200 a');
    expect(isFull()).toBe(true);
    expect(control.current?.nextChange()).toBe(false);
    // Without bars, the same places count.
    await screen.rerender(<View files={[large]} control={control} wrap={false} />);
    await rest();
    expect(control.current?.nextChange(-1)).toBe(true);
    await rest();
    expect(inView(document.querySelector('[data-nd-gone="4960"]'))).toBe(true);
  });

  test('leave a line in their place when a person takes one back, and the old lines stay closed or open', async () => {
    await render(<FileReverts />);
    await rest();
    await page.getByRole('button', { name: '2 lines removed here' }).click();
    expect(goneRows()).toHaveLength(3);
    const place = topOf(changeAt(0));
    const press = find('button', changeAt(0));
    press.focus();
    press.click();
    await rest();
    expect(topOf(revertedLine())).toBeCloseTo(place, 0);
    // As high as the bar that stood there
    expect(revertedLine().offsetHeight).toBe(28);
    expect(textOf(revertedLine().nextElementSibling?.firstElementChild ?? undefined)).toBe('old 4 end');
    expect(changeBars()).toEqual(['Change 1 of 1']);
    // The line is a different one now, but the old lines are the same.
    expect(goneRows()).toEqual([]);
    await expect.element(page.getByRole('button', { name: 'Undo' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await rest();
    expect(topOf(changeAt(0))).toBeCloseTo(place, 0);
    expect(goneRows()).toHaveLength(3);
  });

  test('can have a remark below an old line, and Escape goes to the button of these lines', async () => {
    const places: CodePlace[] = [{ id: 'a', path: 'src/a.ts', side: 'old', line: 5 }];
    await render(
      <View
        files={[small]}
        defaultGoneOpen
        hunkActions={() => undo()}
        places={places}
        renderPlace={(_, isLost) => <textarea aria-label={isLost ? 'Lost' : 'Remark'} />}
      />,
    );
    await rest();
    const field = page.getByRole('textbox', { name: 'Remark' });
    const [above, below] = [...document.querySelectorAll('.nd-listing-gone .nd-listing-line')].slice(1, 3);
    expect(textOf(above)).toBe('old 5');
    expect(topOf(field.element())).toBeGreaterThan(topOf(above));
    expect(topOf(below)).toBeGreaterThan(topOf(field.element()));
    await field.click();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('button', { name: '3 lines removed here' })).toHaveFocus();
  });
});
