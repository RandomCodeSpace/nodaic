import { afterEach, describe, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { page, userEvent } from 'vitest/browser';
import {
  Card,
  ChangedFiles,
  Pane,
  TaskList,
  type ChangedFile,
  type ChangedGroup,
  type TaskItem,
} from '../src/index.ts';
import './column.css';
import { expectNoFaults, expectNoFaultsInAnyLook, setLook } from './setup.ts';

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

  test('with the order that it gets, each task keeps its place, also one that is done', async () => {
    setLook('paper', 'light');
    await render(<TaskList label="Tasks" order="given" tasks={tasks} />);
    expect(texts('.nd-task-title')).toEqual(tasks.map(({ title }) => title));
    expect(page.getByRole('button').elements()).toEqual([]);
    const names = page.getByRole('img').elements();
    expect(names.map((mark) => mark.getAttribute('aria-label'))).toEqual([
      'Not started',
      'Done',
      'Waiting',
      'Running',
      'Done',
      'Running',
    ]);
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
    await render(<TaskList label="Tasks" defaultOpen tasks={tasks} onOpen={open} opens="dialog" />);
    const lint = page.getByRole('button', { name: 'Waiting Lint Waits for: Install' });
    await userEvent.click(lint);
    expect(open).toHaveBeenLastCalledWith('3', lint.element());
    await userEvent.click(page.getByRole('button', { name: 'Done Read 14:02' }));
    expect(open).toHaveBeenLastCalledWith('2', expect.any(HTMLButtonElement));
    expect(new Set(lefts('.nd-task-title')).size).toBe(1);
    await expect.element(lint).toHaveAttribute('aria-haspopup', 'dialog');
    // The first line opens the tasks below it, and no window.
    await expect.element(page.getByRole('button', { name: '2 done' })).not.toHaveAttribute('aria-haspopup');
    await expectNoFaults();
  });

  test('a task that failed says it with a sign and a word, and keeps its place', async () => {
    await render(
      <TaskList
        label="Tasks"
        tasks={[
          { id: '1', title: 'Install', state: 'open' },
          { id: '2', title: 'Lint', state: 'failed', detail: 'The tool is not there' },
          { id: '3', title: 'Survey', state: 'running' },
        ]}
      />,
    );
    expect(texts('.nd-task-title')).toEqual(['Survey', 'Install', 'Lint']);
    await expect.element(page.getByRole('img', { name: 'Failed' })).toBeVisible();
    await expectNoFaults();
  });

  test('is one tab stop with arrow keys, and shows the start of a very long list', async () => {
    const long = Array.from({ length: 300 }, (_, at): TaskItem => ({
      id: String(at),
      title: `Task ${String(at)}`,
      state: at < 150 ? 'done' : 'open',
    }));
    await render(<TaskList label="Tasks" tasks={long} onOpen={() => undefined} />);
    expect(document.querySelectorAll('.nd-task')).toHaveLength(101);
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: '150 done' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await expect
      .element(page.getByRole('button', { name: 'Not started Task 151', exact: true }))
      .toHaveFocus();
    expect(document.querySelectorAll('li > [tabindex="0"]')).toHaveLength(1);
    await userEvent.keyboard('{End}{Enter}');
    expect(document.querySelectorAll('.nd-task')).toHaveLength(151);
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

const drawn = (): number => document.querySelectorAll('.nd-changed-row').length;
const lines = (): string[] => texts('.nd-changed-list > li');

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
    expect(open).toHaveBeenCalledExactlyOnceWith('src/templates/page.html', undefined);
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
    expect(act).toHaveBeenCalledExactlyOnceWith('undo', 'theme.css', undefined);
    expect(lefts('.nd-changed-name, .nd-changed-bar')).toEqual(before);
    await userEvent.click(row, { button: 'right' });
    await expect.element(page.getByRole('menuitem', { name: 'Copy the path' })).toBeVisible();
    await userEvent.keyboard('{Escape}');
  });

  test('of many files, only the ones near the view are in the page', async () => {
    await render(
      <div className="column-pane">
        <ChangedFiles label="Changes" files={many(400)} onOpen={() => undefined} current="src/2.ts" />
      </div>,
    );
    await expect.poll(drawn).toBeLessThan(80);
    expect(drawn()).toBeGreaterThan(10);
    const view = document.querySelector('.nd-changed-view');
    expect(view?.clientHeight).toBe(320);
    expect(view?.scrollHeight).toBe(400 * 28);
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: /^2\.ts/ })).toHaveFocus();
    await userEvent.keyboard('{End}');
    await expect.element(page.getByRole('button', { name: /^399\.ts/ })).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(page.getByRole('button', { name: /^398\.ts/ })).toHaveFocus();
    expect(document.querySelectorAll('.nd-changed [data-key][tabindex="0"]')).toHaveLength(1);
    expect(drawn()).toBeLessThan(400);
  });
});

test('a long list of files that gets short has no empty room below it', async () => {
  await render(
    <div className="column-pane">
      <ChangedFiles
        label="Changes"
        groups={[
          { id: 'open', title: 'Not committed', files: many(400) },
          { id: 'done', title: 'Committed', files: [{ path: 'readme.md', added: 1, removed: 0 }] },
        ]}
        filterLabel="Filter by path"
        onOpen={() => undefined}
      />
    </div>,
  );
  const view = document.querySelector('.nd-changed-view');
  await expect.poll(drawn).toBeLessThan(80);
  expect(view?.scrollHeight).toBeGreaterThan(400 * 28);
  const said = vi.fn();
  new MutationObserver((changes) => {
    for (const { target } of changes) if (target.textContent) said(target.textContent);
  }).observe(document.body, { childList: true, subtree: true });
  await userEvent.type(page.getByRole('searchbox'), 'readme');
  await expect.poll(() => view?.scrollHeight).toBeLessThan(200);
  await expect.poll(() => said.mock.calls.flat()).toContain('1 file');
  await userEvent.keyboard('{Escape}');
  await expect.poll(() => view?.scrollHeight).toBeGreaterThan(400 * 28);
  await page.getByRole('button', { name: /^Not committed/ }).click();
  await expect.poll(() => view?.scrollHeight).toBeLessThan(400);
});

describe('changed files in groups', () => {
  const groups: ChangedGroup[] = [
    {
      id: 'open',
      title: 'Not committed',
      files: [
        { path: 'assets/theme.css', added: 7, removed: 2 },
        { path: 'docs/colors.md', added: 64, removed: 0, viewed: true },
        { path: 'assets/theme.dark.css', added: 1, removed: 1 },
        { path: 'readme.md', added: 1, removed: 0 },
      ],
    },
    { id: 'done', title: 'Committed', files: [{ path: 'assets/theme.css', added: 3, removed: 0 }] },
  ];
  test('each group folds, and each folder has one line', async () => {
    setLook('paper', 'light');
    const open = vi.fn();
    await render(
      <ChangedFiles
        label="Changes"
        groups={groups}
        folders
        onOpen={open}
        current="assets/theme.css"
        currentGroup="open"
      />,
    );
    expect(lines()).toEqual([
      'Not committed 4',
      'readme.md  +1',
      'assets/',
      'theme.css  +7 −2',
      'theme.dark.css  +1 −1',
      'docs/',
      'colors.md  +64',
      'Committed 1',
      'assets/',
      'theme.css  +3',
    ]);
    expect(document.querySelectorAll('[aria-current="true"]')).toHaveLength(1);
    await expect.element(page.getByRole('button', { name: 'colors.md +64 Viewed' })).toBeVisible();
    await expectNoFaultsInAnyLook();
    await userEvent.click(page.getByRole('button', { name: 'theme.css +3' }));
    expect(open).toHaveBeenLastCalledWith('assets/theme.css', 'done');
    const title = page.getByRole('button', { name: 'Not committed 4' });
    await userEvent.click(title);
    await expect.element(title).toHaveAttribute('aria-expanded', 'false');
    expect(lines()).toHaveLength(4);
  });

  test('a file with comments has their sign in the place of the tick', async () => {
    const files = [
      { path: 'one.ts', added: 1, removed: 0, comments: 1 },
      { path: 'two.ts', added: 2, removed: 0, comments: 1204, viewed: true },
      { path: 'three.ts', added: 3, removed: 0, comments: 0 },
    ];
    await render(<ChangedFiles label="Changes" files={files} onOpen={() => undefined} />);
    await expect.element(page.getByRole('button', { name: /one\.ts \+1.* 1 comment$/ })).toBeVisible();
    await expect
      .element(page.getByRole('button', { name: /two\.ts .* 1,204 comments, Viewed$/ }))
      .toBeVisible();
    const [first, second, ...more] = document.querySelectorAll<HTMLElement>('.nd-changed-mark');
    expect(more).toHaveLength(0);
    expect(first?.dataset['icon']).toBe(second?.dataset['icon']);
    // It stands before the names, and all names start on one line.
    const starts = [...document.querySelectorAll('.nd-changed-name')].map(
      (name) => name.getBoundingClientRect().left,
    );
    expect(new Set(starts).size).toBe(1);
    expect(first?.getBoundingClientRect().right).toBeLessThanOrEqual(starts[0] ?? 0);
    await expectNoFaultsInAnyLook();
  });

  test.each(['ltr', 'rtl'])('the keys go through groups and files, and fold (%s)', async (dir) => {
    document.documentElement.setAttribute('dir', dir);
    const [on, off] = dir === 'rtl' ? ['{ArrowLeft}', '{ArrowRight}'] : ['{ArrowRight}', '{ArrowLeft}'];
    await render(<ChangedFiles label="Changes" groups={groups} folders onOpen={() => undefined} />);
    const title = page.getByRole('button', { name: 'Not committed 4' });
    await userEvent.tab();
    await expect.element(title).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await expect.element(page.getByRole('button', { name: 'theme.css +7 −2' })).toHaveFocus();
    // From a file to its title, and then it folds.
    await userEvent.keyboard(off);
    await expect.element(title).toHaveFocus();
    await userEvent.keyboard(off);
    await expect.element(title).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard(on);
    await expect.element(title).toHaveAttribute('aria-expanded', 'true');
  });

  test('the field keeps the files with its letters, also in a group that is closed', async () => {
    await render(
      <ChangedFiles
        label="Changes"
        groups={groups.map((group) => Object.assign({}, group, { open: false }))}
        folders
        filterLabel="Filter by path"
        onOpen={() => undefined}
      />,
    );
    expect(lines()).toEqual(['Not committed 4', 'Committed 1']);
    const field = page.getByRole('searchbox', { name: 'Filter by path' });
    await userEvent.type(field, 'DARK');
    expect(lines()).toEqual(['Not committed 1', 'assets/', 'theme.dark.css  +1 −1']);
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await expect.element(page.getByRole('button', { name: /^theme.dark.css/ })).toHaveFocus();
    await userEvent.type(field, 'x');
    await expect.element(page.getByText('No match.')).toBeVisible();
    await expectNoFaultsInAnyLook();
    await userEvent.keyboard('{Escape}');
    await expect.element(field).toHaveValue('');
    expect(lines()).toEqual(['Not committed 4', 'Committed 1']);
  });

  test('an action knows the group of its file', async () => {
    const act = vi.fn();
    await render(
      <ChangedFiles
        label="Changes"
        groups={groups}
        onOpen={() => undefined}
        actions={() => [{ value: 'undo', label: 'Take it back' }]}
        onAction={act}
      />,
    );
    await userEvent.click(page.getByRole('button', { name: /^theme.css.*\+3/ }), { button: 'right' });
    await userEvent.click(page.getByRole('menuitem', { name: 'Take it back' }));
    expect(act).toHaveBeenCalledExactlyOnceWith('undo', 'assets/theme.css', 'done');
  });
});

test('a word says what happened to a file, and the numbers keep their columns', async () => {
  await render(
    <ChangedFiles
      label="Changes"
      files={[
        { path: 'src/new.ts', added: 12, removed: 0, kind: 'new' },
        { path: 'src/old.ts', added: 0, removed: 7, kind: 'deleted' },
        { path: 'logo.png', added: 0, removed: 0, kind: 'binary' },
        { path: 'src/same.ts', added: 2, removed: 2 },
      ]}
      onOpen={() => undefined}
    />,
  );
  expect(texts('.nd-changed-kind')).toEqual(['New', 'Deleted', 'Binary']);
  await expect.element(page.getByRole('button', { name: 'new.ts src/ New +12' })).toBeVisible();
  const columns = [...document.querySelectorAll('.nd-changed-count[data-side="added"]')].map((count) =>
    Math.round(count.getBoundingClientRect().right),
  );
  expect(new Set(columns).size).toBe(1);
  await expectNoFaults();
});

test('from right to left, a path keeps its form and begins at the side of the page', async () => {
  document.documentElement.setAttribute('dir', 'rtl');
  await render(
    <ChangedFiles label="Changes" files={[{ path: 'templates/post.html', added: 1, removed: 1 }]} />,
  );
  const [list, name, folder] = ['.nd-changed', '.nd-changed-name', '.nd-changed-folder'].map((part) =>
    document.querySelector(part)?.getBoundingClientRect(),
  );
  expect(name?.right).toBeCloseTo(list?.right ?? 0, 0);
  expect(folder?.right).toBeCloseTo(name?.right ?? 0, 0);
});

test('a column at the side has the ground of a sidebar, and a card in it a ground of its own', async () => {
  setLook('paper', 'light');
  await render(
    <Pane label="Facts">
      <Card>A card</Card>
    </Pane>,
  );
  const [pane, card] = ['.nd-side-pane', '.nd-card'].map((part) => {
    const element = document.querySelector(part);
    return element && getComputedStyle(element).backgroundColor;
  });
  expect([pane, card]).toEqual(['rgb(234, 231, 224)', 'rgb(252, 251, 248)']);
  await expect.element(page.getByRole('complementary', { name: 'Facts' })).toBeVisible();
});
