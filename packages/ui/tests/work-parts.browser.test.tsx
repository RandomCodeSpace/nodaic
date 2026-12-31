import { afterEach, describe, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { page, userEvent } from 'vitest/browser';
import { ChangedFiles, TaskList, type ChangedFile, type TaskItem } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

afterEach(() => {
  document.documentElement.removeAttribute('dir');
});

const texts = (selector: string): string[] =>
  [...document.querySelectorAll(selector)].map(({ textContent }) => textContent.trim());

const lefts = (selector: string): number[] =>
  [...document.querySelectorAll(selector)].map((part) => Math.round(part.getBoundingClientRect().left));

describe('a list of tasks', () => {
  const tasks: TaskItem[] = [
    { id: '1', title: 'Install', state: 'open' },
    { id: '2', title: 'Read', state: 'done', end: '14:02' },
    { id: '3', title: 'Lint', state: 'waiting', detail: 'Waits for: Install' },
    { id: '4', title: 'Check the contrast', state: 'running' },
    { id: '5', title: 'List', state: 'done', end: '14:03' },
    { id: '6', title: 'Survey', state: 'running' },
  ];

  test('has what is done in one line, then what runs, then the rest in its order', async () => {
    setLook('paper', 'light');
    const changed = vi.fn();
    await render(<TaskList label="Tasks" tasks={tasks} onOpenChange={changed} />);
    expect(texts('.nd-task-title')).toEqual(['2 done', 'Check the contrast', 'Survey', 'Install', 'Lint']);
    const fold = page.getByRole('button', { name: '2 done' });
    await expect.element(fold).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(fold);
    expect(changed).toHaveBeenLastCalledWith(true);
    expect(texts('.nd-task-title')).toEqual([
      '2 done',
      'Read',
      'List',
      'Check the contrast',
      'Survey',
      'Install',
      'Lint',
    ]);
    // Each state has a name, and all titles start at one place.
    const names = page.getByRole('img').elements();
    expect(names.map((mark) => mark.getAttribute('aria-label'))).toEqual([
      'Done',
      'Done',
      'Running',
      'Running',
      'Not started',
      'Waiting',
    ]);
    expect(new Set(lefts('.nd-task-title, .nd-task-detail')).size).toBe(1);
    await expectNoFaults();
  });

  test('a mark stands in the middle of the first line, and nothing moves', async () => {
    await render(<TaskList label="Tasks" defaultOpen tasks={tasks} />);
    for (const row of document.querySelectorAll('.nd-task')) {
      const mark = row.firstElementChild?.getBoundingClientRect();
      const title = row.querySelector('.nd-task-title')?.getBoundingClientRect();
      if (!mark || !title) throw new Error('No mark');
      expect(Math.abs(mark.top + mark.height / 2 - (title.top + 10)), row.textContent).toBeLessThan(2);
    }
    expect(document.getAnimations()).toEqual([]);
  });

  test('with a press, each task is a button, also one that is done', async () => {
    setLook('paper', 'light');
    const open = vi.fn();
    await render(<TaskList label="Tasks" defaultOpen tasks={tasks} onOpen={open} />);
    const lint = page.getByRole('button', { name: 'Waiting Lint Waits for: Install' });
    await expect.element(lint).toHaveAttribute('aria-haspopup', 'dialog');
    await userEvent.click(lint);
    expect(open).toHaveBeenLastCalledWith('3', lint.element());
    await userEvent.click(page.getByRole('button', { name: 'Done Read 14:02' }));
    expect(open).toHaveBeenLastCalledWith('2', expect.any(HTMLButtonElement));
    expect(new Set(lefts('.nd-task-title')).size).toBe(1);
    await expectNoFaults();
  });

  test('all is done, and nothing is done', async () => {
    const screen = await render(
      <TaskList label="Tasks" tasks={[{ id: '1', title: 'Read', state: 'done' }]} />,
    );
    expect(texts('li')).toEqual(['1 done']);
    await screen.rerender(<TaskList label="Tasks" tasks={[{ id: '1', title: 'Read', state: 'open' }]} />);
    expect(texts('li')).toEqual(['Read']);
    expect(document.querySelectorAll('button')).toHaveLength(0);
  });
});

/** The parts of each bar. */
const ends = (): Record<string, string>[] =>
  [...document.querySelectorAll('.nd-changed-bar')].map((bar) =>
    Object.fromEntries(
      [...bar.querySelectorAll('path')].map((part) => [part.dataset['side'], part.getAttribute('d') ?? '']),
    ),
  );

const many = (count: number): ChangedFile[] =>
  Array.from({ length: count }, (_, at) => ({ path: `src/${String(at)}.ts`, added: at, removed: 0 }));

describe('changed files', () => {
  const files: ChangedFile[] = [
    { path: 'src/templates/page.html', added: 1, removed: 1 },
    { path: 'theme.css', added: 2000, removed: 1 },
    {
      path: 'src/a/very/long/folder/with/many/names/and/more/of/them/contrast.test.ts',
      added: 0,
      removed: 100,
    },
  ];
  test('all bars start at one place, and a small change stays visible beside a large one', async () => {
    setLook('paper', 'light');
    const open = vi.fn();
    await render(<ChangedFiles label="Changes" files={files} onOpen={open} current="theme.css" />);
    expect(ends()).toEqual([
      { added: 'M0 0H2V8H0z', removed: 'M2 0H3V8H2z' },
      { added: 'M0 0H43V8H0z', removed: 'M43 0H44V8H43z' },
      { removed: 'M0 0H10V8H0z' },
    ]);
    expect(new Set(lefts('.nd-changed-bar')).size).toBe(1);
    await userEvent.click(page.getByRole('button', { name: 'page.html src/templates/ +1 −1' }));
    expect(open).toHaveBeenCalledExactlyOnceWith('src/templates/page.html');
    await expect
      .element(page.getByRole('button', { name: /^theme.css/ }))
      .toHaveAttribute('aria-current', 'true');
    await expectNoFaults();
  });

  test('the name comes first, and without room its folder is cut', async () => {
    await page.viewport(320, 600);
    await render(<ChangedFiles label="Changes" files={files} />);
    expect(texts('.nd-changed-name')[0]).toBe('page.html src/templates/');
    const { scrollWidth, clientWidth } = document.documentElement;
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    expect(document.querySelectorAll('button')).toHaveLength(0);
  });

  test('one menu and one toolbar are for all files, and nothing moves', async () => {
    const act = vi.fn();
    await render(
      <ChangedFiles
        label="Changes"
        files={files}
        onOpen={() => undefined}
        actions={(path) => [
          { value: 'copy', label: 'Copy the path', copies: path },
          { value: 'undo', label: 'Take it back', danger: true },
        ]}
        onAction={act}
      />,
    );
    const row = page.getByRole('button', { name: /^theme.css/ });
    const before = lefts('.nd-changed-name, .nd-changed-bar');
    await userEvent.hover(row);
    await userEvent.click(page.getByRole('button', { name: 'More actions' }));
    await userEvent.click(page.getByRole('menuitem', { name: 'Take it back' }));
    expect(act).toHaveBeenCalledExactlyOnceWith('undo', 'theme.css');
    expect(lefts('.nd-changed-name, .nd-changed-bar')).toEqual(before);
    await userEvent.click(row, { button: 'right' });
    await expect.element(page.getByRole('menuitem', { name: 'Copy the path' })).toBeVisible();
    await userEvent.keyboard('{Escape}');
  });

  test('many files have a button for the others, and a few more do not', async () => {
    const screen = await render(<ChangedFiles label="Changes" files={many(340)} />);
    expect(texts('.nd-changed-row')).toHaveLength(100);
    await userEvent.click(page.getByRole('button', { name: 'Show 240 more' }));
    expect(texts('.nd-changed-row')).toHaveLength(340);
    await screen.unmount();
    await render(<ChangedFiles label="Changes" files={many(105)} />);
    expect(texts('.nd-changed-row')).toHaveLength(105);
  });
});
