// Commands with their output, and the line where a person types the next one.
import { createRef, useState, type ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  CommandLog,
  CommandPrompt,
  type CommandEntry,
  type CommandLogControl,
  type CommandLogProps,
} from '../src/index.ts';
import './rooms.css';
import { expectNoFaultsInAnyLook, setLook } from './setup.ts';

const linesOf = (name: string, count: number): string =>
  Array.from({ length: count }, (_, at) => `${name} line ${String(at + 1)} end`).join('\n');
const entry = (name: string, count: number, more: Partial<CommandEntry> = {}): CommandEntry => ({
  id: name,
  command: `run ${name}`,
  output: linesOf(name, count),
  result: '1.9 s',
  ...more,
});
const Log = (props: Omit<CommandLogProps, 'label'>): ReactElement => (
  <CommandLog label="The terminal" className="test-box" {...props} />
);
const all = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(selector)];
const find = (selector: string): HTMLElement => {
  const [element] = all(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
};
const view = (): HTMLElement => find('.nd-log');
const topOf = (element: Element | undefined): number =>
  (element?.getBoundingClientRect().top ?? Number.NaN) - view().getBoundingClientRect().top;
const headOf = (name: string): HTMLElement | undefined =>
  all('.nd-log-head').find((head) => head.textContent.startsWith(`run ${name}`));
const toGo = (): number => view().scrollHeight - view().scrollTop - view().clientHeight;
const frames = async (count = 3): Promise<void> => {
  for (let at = 0; at < count; at += 1) await new Promise((done) => requestAnimationFrame(done));
};
const wait = (time: number): Promise<void> => new Promise((done) => void setTimeout(done, time));
const rest = async (): Promise<void> => {
  await new Promise((done) => {
    setTimeout(done, 260);
  });
  await frames();
};
/** Where a line stands in the view. */
const lineTop = (text: string): number => {
  for (const pre of all('.nd-log-lines')) {
    const walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const at = (node.nodeValue ?? '').indexOf(text);
      if (at < 0) continue;
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + text.length);
      return range.getBoundingClientRect().top - view().getBoundingClientRect().top;
    }
  }
  return Number.NaN;
};
/** A person scrolls. */
const goUp = async (by: number): Promise<void> => {
  view().dispatchEvent(new WheelEvent('wheel', { deltaY: -by, bubbles: true }));
  view().scrollTop -= by;
  await rest();
};

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(700, 700);
});
afterEach(() => {
  document.documentElement.removeAttribute('dir');
});

const grows = (count: number, more: Partial<CommandEntry> = {}): ReactElement => (
  <Log entries={[entry('one', 30), entry('two', count, { state: 'running', result: undefined, ...more })]} />
);

function Prompt({ onRun }: { onRun: (command: string) => void }): ReactElement {
  const [value, setValue] = useState('');
  return (
    <CommandPrompt
      label="Command"
      value={value}
      onValueChange={setValue}
      onRun={(command) => {
        onRun(command);
        setValue('');
      }}
    />
  );
}

describe('a log', () => {
  test('has a head of 32 px for each command, its result in words, and buttons below the last output', async () => {
    const press = vi.fn();
    await render(
      <Log
        entries={[
          entry('build', 2),
          entry('empty', 0, { output: undefined }),
          entry('check', 2, { state: 'failed', result: 'exit 1, 0.3 s' }),
        ]}
        actions={
          <Button size="small" onClick={press}>
            Add to the message
          </Button>
        }
      />,
    );
    await expect.element(page.getByRole('group', { name: 'The terminal' })).toBeVisible();
    expect(all('.nd-log-command').map((command) => command.textContent)).toEqual([
      'run build',
      'run empty',
      'run check',
    ]);
    expect(find('.nd-log-command').clientHeight).toBe(20);
    expect(headOf('build')?.offsetHeight).toBe(32);
    expect(all('.nd-log-result').map((result) => result.textContent)).toEqual([
      'done1.9 s',
      'done1.9 s',
      'failedexit 1, 0.3 s',
    ]);
    await page.getByRole('button', { name: 'Add to the message' }).click();
    expect(press).toHaveBeenCalledOnce();
    expect(all('.nd-log-foot')).toHaveLength(1);
    await expect.element(page.getByRole('button', { name: 'Copy', exact: true })).toBeVisible();
    await expectNoFaultsInAnyLook();
  });

  test('the head stays at the top while its output scrolls, also when its start is not in the page', async () => {
    await render(<Log entries={[entry('one', 900), entry('two', 5)]} />);
    await rest();
    await goUp(5000);
    expect(headOf('one')).toBeDefined();
    expect(topOf(headOf('one'))).toBeCloseTo(1, 0);
    expect(find('.nd-log-entry').hasAttribute('data-nd-over')).toBe(true);
    // The head takes no room from the lines below it.
    const [first, second] = all('.nd-log-lines');
    expect(second?.getBoundingClientRect().top).toBeCloseTo(first?.getBoundingClientRect().bottom ?? 0, 0);
  });

  test('a command of many lines does not cover its output', async () => {
    await render(<Log entries={[entry('one', 90, { command: `cat <<END\n${linesOf('text', 60)}` })]} />);
    await rest();
    expect(find('.nd-log-head').offsetHeight).toBeLessThan(140);
  });

  test('draws only what is near the view, and has no empty place in it', async () => {
    const entries = Array.from({ length: 50 }, (_, at) => entry(`c${String(at)}`, 10_000));
    await render(<Log entries={entries} />);
    await rest();
    expect(toGo()).toBeLessThan(2);
    expect(lineTop('c49 line 10000 end')).toBeGreaterThan(400);
    expect(view().querySelectorAll('*').length).toBeLessThan(150);
    // All of them are there: 500,000 lines of 20 px.
    expect(view().scrollHeight).toBeGreaterThan(9_000_000);
    for (const place of [0.5, 0.1, 0]) {
      view().scrollTop = view().scrollHeight * place;
      await rest();
      const { left, top } = view().getBoundingClientRect();
      for (let y = 40; y < 560; y += 60)
        expect(document.elementFromPoint(left + 40, top + y)?.closest('.nd-log-entry')).not.toBeNull();
      expect(view().querySelectorAll('*').length).toBeLessThan(150);
    }
    // WebKit gives half a pixel.
    expect(Math.abs(lineTop('c0 line 1 end') - 40)).toBeLessThan(1);
  });

  test('an output with a line of a million letters does not stop the page, and a copy has all of them', async () => {
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const output = `start\n${'x'.repeat(1_000_000)}\nend`;
    await render(<Log entries={[entry('long', 0, { output })]} />);
    await rest();
    expect(find('.nd-log-lines').textContent).toContain('… 900,000 more letters');
    await page.getByRole('button', { name: 'Copy', exact: true }).click();
    expect(write.mock.lastCall?.[0]).toBe(output);
    write.mockRestore();
  });
});

/** A place in the last lines: the text node and the letter. */
const placeOf = (text: string): [Text, number] => {
  for (const pre of all('.nd-log-lines')) {
    const walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const at = (node.nodeValue ?? '').indexOf(text);
      if (at >= 0 && node instanceof Text) return [node, at];
    }
  }
  throw new Error(`No ${text}`);
};
const select = (from: string, to: string): string => {
  const [end, at] = placeOf(to);
  document.getSelection()?.setBaseAndExtent(...placeOf(from), end, at + to.length);
  return String(document.getSelection());
};

const writes = (output: string): ReactElement => (
  <Log entries={[entry('one', 0, { output, state: 'running' })]} />
);

describe('a selection of a person', () => {
  afterEach(() => document.getSelection()?.removeAllRanges());

  test('stays while new lines come, one by one and many at once', async () => {
    const screen = await render(grows(120));
    await rest();
    const chosen = select('two line 117 end', 'two line 119 end');
    expect(chosen.split('\n')).toHaveLength(3);
    for (let count = 121; count < 135; count += 1) await screen.rerender(grows(count));
    expect(String(document.getSelection())).toBe(chosen);
    for (let count = 140; count < 700; count += 110) await screen.rerender(grows(count));
    await rest();
    expect(String(document.getSelection())).toBe(chosen);
  });

  test('is on text that does not move, and the log follows its end after it', async () => {
    const control = createRef<CommandLogControl>();
    const make = (count: number): ReactElement => (
      <Log control={control} entries={[entry('two', count, { state: 'running' })]} />
    );
    const screen = await render(make(120));
    await rest();
    const top = lineTop('two line 117 end');
    const chosen = select('two line 117 end', 'two line 119 end');
    for (let count = 121; count < 260; count += 9) await screen.rerender(make(count));
    await rest();
    expect(lineTop('two line 117 end')).toBeCloseTo(top, 0);
    expect(String(document.getSelection())).toBe(chosen);
    expect(toGo()).toBeGreaterThan(1500);
    document.getSelection()?.removeAllRanges();
    await expect.poll(toGo).toBeLessThan(2);
    await screen.rerender(make(261));
    await frames();
    expect(toGo()).toBeLessThan(2);
    // The application can go to the end in each case.
    select('two line 255 end', 'two line 256 end');
    await screen.rerender(make(300));
    await frames();
    expect(toGo()).toBeGreaterThan(500);
    control.current?.toEnd();
    await screen.rerender(make(340));
    await frames();
    expect(toGo()).toBeLessThan(2);
  });

  test.each([0, 1])(
    'made with a double click ends with a click, and the log follows (%i lines)',
    async (some) => {
      const screen = await render(grows(30));
      await rest();
      const lines = all('.nd-log-lines').at(-1) ?? view();
      const place = (x: number, up: number) => ({ position: { x, y: lines.offsetHeight - up } });
      await userEvent.dblClick(lines, place(12, 30));
      expect(document.getSelection()?.isCollapsed).toBe(false);
      if (some > 0) {
        await screen.rerender(grows(30 + some));
        await rest();
      }
      await userEvent.click(lines, place(300, 70));
      expect(document.getSelection()?.isCollapsed).toBe(true);
      await screen.rerender(grows(36));
      await rest();
      expect(toGo()).toBeLessThan(2);
      await screen.rerender(grows(60));
      await rest();
      expect(toGo()).toBeLessThan(2);
    },
  );

  test('stays when a command writes its last line again', async () => {
    const start = linesOf('one', 20);
    const screen = await render(writes(`${start}\nload 10 %`));
    await rest();
    const chosen = select('one line 3 end', 'one line 5 end');
    for (const last of ['load 20 %', 'load 100 %', 'done', 'done\nand more']) {
      await screen.rerender(writes(`${start}\n${last}`));
      expect(find('.nd-log-lines').textContent).toBe(`${start}\n${last}`);
      expect(String(document.getSelection())).toBe(chosen);
    }
    // An output that is a different one, and a shorter one.
    for (const other of ['x', '', linesOf('three', 400)]) {
      await screen.rerender(writes(other));
      await rest();
      expect(all('.nd-log-lines').at(-1)?.textContent ?? '').toBe(other.split('\n').slice(-50).join('\n'));
    }
  });

  test('of all takes each line of each command, also the ones that are not in the page', async () => {
    const entries = [entry('one', 3000), entry('empty', 0, { output: undefined }), entry('two', 5)];
    await render(<Log entries={entries} />);
    await rest();
    view().focus();
    await userEvent.keyboard('{Control>}a{/Control}');
    const data = new DataTransfer();
    const copy = new ClipboardEvent('copy', { clipboardData: data, bubbles: true, cancelable: true });
    find('.nd-log-lines').dispatchEvent(copy);
    expect(copy.defaultPrevented).toBe(true);
    // Firefox gives the event a copy.
    expect((copy.clipboardData ?? data).getData('text/plain')).toBe(
      `run one\n${linesOf('one', 3000)}\nrun empty\nrun two\n${linesOf('two', 5)}`,
    );
    // A selection of some lines is a copy of the browser.
    select('two line 1 end', 'two line 2 end');
    const some = new ClipboardEvent('copy', { clipboardData: data, bubbles: true, cancelable: true });
    find('.nd-log-lines').dispatchEvent(some);
    expect(some.defaultPrevented).toBe(false);
  });
});

const heads = (): HTMLElement[] => all('.nd-log-head').filter((head) => head.offsetHeight > 0);

const notes = (): string[] => all('.nd-log-note').map((one) => one.textContent.trim());

const said = (): string[] => all('[role="status"]').map((region) => region.textContent);

const ends = (more: Partial<CommandEntry>): ReactElement => (
  <Log entries={[entry('two', 5, { result: '3 s', ...more })]} />
);

describe('the words of the application', () => {
  const note = 'Earlier output was dropped.';
  const problem = 'The connection closed before the command finished.';

  test('stand above and below the output, and take no room without a text', async () => {
    const plain = [entry('one', 3), entry('two', 3, { state: 'failed' })];
    const screen = await render(<Log entries={plain} />);
    await rest();
    expect(notes()).toEqual([]);
    const elements = view().querySelectorAll('*').length;
    await screen.rerender(<Log entries={plain.map((one) => ({ ...one, note: '', problem: undefined }))} />);
    expect(view().querySelectorAll('*').length).toBe(elements);
    await screen.rerender(
      <Log entries={[plain[0] ?? entry('one', 3), entry('two', 3, { note, problem })]} />,
    );
    const [above, below] = all('.nd-log-note');
    expect(notes()).toEqual([note, problem]);
    expect(topOf(above)).toBeLessThan(lineTop('two line 1 end'));
    expect(topOf(below)).toBeGreaterThan(lineTop('two line 3 end'));
    // The words start where the lines start.
    const lines = all('.nd-log-lines').at(-1);
    for (const one of [above, below])
      expect(
        (one?.getBoundingClientRect().left ?? 0) +
          Number.parseFloat(getComputedStyle(one ?? document.body).paddingLeft),
      ).toBeCloseTo(lines?.getBoundingClientRect().left ?? 0, 0);
    // A command without an output has them too.
    await screen.rerender(<Log entries={[entry('no', 0, { output: undefined, note, problem })]} />);
    await rest();
    expect(notes()).toEqual([note, problem]);
    await expectNoFaultsInAnyLook();
  });

  test('stand at the side of their own language, and a problem has a sign', async () => {
    const words = 'انقطع الاتصال قبل نهاية الأمر';
    await render(<Log entries={[entry('one', 3, { note: words, problem: words })]} />);
    await rest();
    for (const one of all('.nd-log-note')) {
      const range = document.createRange();
      range.selectNodeContents(one);
      const text = range.getBoundingClientRect();
      const box = one.getBoundingClientRect();
      expect(box.right - text.right).toBeCloseTo(12, 0);
      expect(text.left - box.left).toBeGreaterThan(100);
    }
    expect(all('.nd-log-note > .nd-icon')).toHaveLength(1);
  });

  test('a command that failed or stopped says it, also without a result', async () => {
    const states = ['failed', 'stopped', 'done'] as const;
    await render(<Log entries={states.map((state) => entry(state, 1, { state, result: undefined }))} />);
    await rest();
    const words = all('.nd-log-result');
    expect(words.map((one) => one.textContent)).toEqual(['failed', 'stopped', 'done']);
    expect(words.map((one) => one.querySelector('.nd-hidden') === null)).toEqual([true, true, false]);
  });

  test('stay at the two ends of a long output that grows and loses its start', async () => {
    const lines = linesOf('one', 1200).split('\n');
    const make = (from: number, to: number): ReactElement => (
      <Log entries={[entry('one', 0, { output: lines.slice(from, to), note, problem, state: 'running' })]} />
    );
    const screen = await render(make(0, 900));
    await rest();
    // The start is not in the page, so its words are not there.
    expect(notes()).toEqual([problem]);
    for (let at = 10; at < 200; at += 40) await screen.rerender(make(at, 900 + at));
    await rest();
    expect(notes()).toEqual([problem]);
    expect(topOf(all('.nd-log-note')[0])).toBeGreaterThan(lineTop('one line 1070 end'));
    expect(toGo()).toBeLessThan(2);
    view().scrollTop = 0;
    await rest();
    expect(notes()).toEqual([note]);
    expect(topOf(all('.nd-log-note')[0])).toBeLessThan(lineTop('one line 171 end'));
  });

  test('are not in a copy', async () => {
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await render(<Log entries={[entry('one', 3, { note, problem })]} />);
    await rest();
    await page.getByRole('button', { name: 'Copy', exact: true }).click();
    expect(write.mock.lastCall?.[0]).toBe(linesOf('one', 3));
    write.mockRestore();
    // Over all of it, from the head to the foot.
    document.getSelection()?.setBaseAndExtent(find('.nd-log-command'), 0, find('.nd-log-foot'), 0);
    const text = String(document.getSelection());
    expect(text).toContain('one line 3 end');
    expect(text).not.toContain('Earlier');
    expect(text).not.toContain('connection');
    document.getSelection()?.removeAllRanges();
  });

  test('a screen reader hears a problem one time', async () => {
    // The words of the last test go away.
    await expect.poll(() => said().join(''), { timeout: 4000 }).toBe('');
    const screen = await render(ends({ state: 'running' }));
    await rest();
    await screen.rerender(ends({ state: 'running', problem }));
    await wait(300);
    expect(said().join('')).toBe('');
    await screen.rerender(ends({ state: 'failed', problem }));
    await expect.poll(said).toContain(`run two, failed, 3 s. ${problem}`);
    await expect.poll(() => said().join(''), { timeout: 4000 }).toBe('');
    await screen.rerender(ends({ state: 'failed', problem, output: 'x' }));
    await wait(300);
    expect(said().join('')).toBe('');
    // A problem that comes after the end is alone.
    await screen.rerender(ends({ state: 'failed', problem: 'No room is left.' }));
    await expect.poll(said).toContain('No room is left.');
  });
});

describe('a long command', () => {
  const command = `run ${'a-long-word-of-a-command '.repeat(9)}--end`;

  test('has all its lines at its start, and one line of 32 px while it stays at the top', async () => {
    await page.viewport(360, 700);
    await render(<Log entries={[entry('one', 900, { command }), entry('two', 3)]} />);
    await rest();
    // Its start is not in the page.
    await goUp(5000);
    expect(heads()[0]?.offsetHeight).toBe(32);
    expect(topOf(heads()[0])).toBeCloseTo(1, 0);
    view().scrollTop = 0;
    await rest();
    const [bar, full] = heads();
    expect(full?.textContent).toContain('--end');
    expect(full?.offsetHeight).toBeGreaterThan(80);
    expect(topOf(full)).toBeCloseTo(topOf(bar), 0);
    // The bar is behind the full head, and takes no room.
    const { left, top } = view().getBoundingClientRect();
    expect(full?.contains(document.elementFromPoint(left + 40, top + 16))).toBe(true);
    expect(lineTop('one line 1 end')).toBeCloseTo(topOf(full) + (full?.offsetHeight ?? 0) + 6, -1);
    const height = view().scrollHeight;
    view().scrollTop = 400;
    await rest();
    expect(view().scrollHeight).toBe(height);
    expect(bar?.offsetHeight).toBe(32);
    expect(topOf(bar)).toBeCloseTo(1, 0);
    expect(bar?.contains(document.elementFromPoint(left + 40, top + 16))).toBe(true);
    expect(document.elementFromPoint(left + 40, top + 40)?.closest('.nd-log-output')).not.toBeNull();
    // A screen reader hears the command one time.
    expect(bar?.getAttribute('aria-hidden')).toBe('true');
    await expectNoFaultsInAnyLook();
  });
});

describe('an output that grows', () => {
  test('stays at its end, and only its last element gets a new text', async () => {
    const screen = await render(grows(120));
    await rest();
    expect(toGo()).toBeLessThan(2);
    await expect.element(page.getByText('Running. New lines appear here.')).toBeVisible();
    const changed = new Set<Node | null>();
    const watch = new MutationObserver((records) => {
      for (const { target } of records) changed.add(target.parentElement?.closest('.nd-log-lines') ?? target);
    });
    watch.observe(find('.nd-log-body'), { childList: true, characterData: true, subtree: true });
    for (let count = 121; count < 140; count += 1) await screen.rerender(grows(count));
    await frames();
    expect([...changed]).toEqual([all('.nd-log-lines').at(-1)]);
    watch.disconnect();
    // Over the end of an element of 50 lines too
    for (let count = 140; count < 260; count += 7) await screen.rerender(grows(count));
    await frames();
    expect(lineTop('two line 259 end')).toBeGreaterThan(400);
    expect(toGo()).toBeLessThan(2);
  });

  test('does not move the reader who went up, and follows again at the end', async () => {
    const screen = await render(grows(400));
    await rest();
    await goUp(1500);
    const seen = 'two line 330 end';
    const top = lineTop(seen);
    expect(top).toBeGreaterThan(-600);
    for (let count = 401; count < 520; count += 9) await screen.rerender(grows(count));
    await rest();
    expect(lineTop(seen)).toBeCloseTo(top, 0);
    view().scrollTop = view().scrollHeight;
    await rest();
    await screen.rerender(grows(600));
    await frames();
    expect(toGo()).toBeLessThan(2);
  });

  test('the application goes to the end, for example after a person started a command', async () => {
    const control = createRef<CommandLogControl>();
    const entries = [entry('one', 400)];
    const screen = await render(<Log entries={entries} control={control} />);
    await rest();
    await goUp(3000);
    await screen.rerender(<Log entries={[...entries, entry('two', 1)]} control={control} />);
    await frames();
    expect(toGo()).toBeGreaterThan(1000);
    control.current?.toEnd();
    await frames();
    expect(toGo()).toBeLessThan(2);
  });

  test('a screen reader hears the end of a command, and no line of it', async () => {
    const screen = await render(grows(3));
    await rest();
    expect(view().closest('[aria-live]')).toBeNull();
    expect(view().querySelector('[aria-live], [role="log"], [role="status"]')).toBeNull();
    await screen.rerender(grows(4));
    await screen.rerender(grows(5, { state: 'failed', result: 'exit 1' }));
    await expect
      .poll(() => all('[role="status"]').map((region) => region.textContent))
      .toContain('run two, failed, exit 1');
  });

  test('the focus stays in the log when a new command takes the buttons away', async () => {
    const screen = await render(<Log entries={[entry('one', 3)]} />);
    await rest();
    const copy = page.getByRole('button', { name: 'Copy', exact: true }).element();
    if (copy instanceof HTMLElement) copy.focus();
    await screen.rerender(<Log entries={[entry('one', 3), entry('two', 3)]} />);
    await expect.poll(() => document.activeElement).toBe(view());
  });
});

test('from right to left, the output still goes from left to right', async () => {
  document.documentElement.dir = 'rtl';
  await render(<Log entries={[entry('one', 3)]} actions={<Button size="small">Send</Button>} />);
  expect(getComputedStyle(find('.nd-log-output')).direction).toBe('ltr');
  expect(getComputedStyle(find('.nd-log-head')).direction).toBe('ltr');
  expect(getComputedStyle(find('.nd-log-foot')).direction).toBe('rtl');
});

test('the HTML of a server has the end of the last command, and no style', () => {
  const html = renderToString(<Log entries={[entry('one', 5000), entry('two', 5000)]} />);
  expect(html).toContain('two line 5000 end');
  expect(html).not.toContain('two line 100 end');
  expect(html).not.toContain('style=');
});

describe('the line for a command', () => {
  test('runs with Enter, is 32 px high, and has a sign that nobody hears', async () => {
    const run = vi.fn();
    await render(<Prompt onRun={run} />);
    const field = page.getByRole('textbox', { name: 'Command', exact: true });
    await field.click();
    await userEvent.keyboard('{Enter}');
    expect(run).not.toHaveBeenCalled();
    await userEvent.keyboard('git status{Enter}');
    expect(run).toHaveBeenCalledExactlyOnceWith('git status');
    await expect.element(field).toHaveValue('');
    expect(field.element().getBoundingClientRect().height).toBe(32);
    expect(getComputedStyle(find('.nd-log-prompt'), '::before').content).toContain('$');
    expect(field.element().getAttribute('spellcheck')).toBe('false');
    await expectNoFaultsInAnyLook();
  });

  test('does not draw again with a log beside it, and uses the newest functions', async () => {
    const run = vi.fn();
    const make = (at: number): ReactElement => (
      <CommandPrompt
        label="Command"
        value="ls"
        onValueChange={() => undefined}
        onRun={(command) => run(command, at)}
      />
    );
    const screen = await render(make(0));
    const field = page.getByRole('textbox', { name: 'Command', exact: true });
    const changes: MutationRecord[] = [];
    const watch = new MutationObserver((records) => changes.push(...records));
    watch.observe(field.element(), { attributes: true });
    for (let at = 1; at < 6; at += 1) await screen.rerender(make(at));
    await frames();
    expect(changes).toHaveLength(0);
    watch.disconnect();
    await field.click();
    await userEvent.keyboard('{Enter}');
    expect(run).toHaveBeenCalledExactlyOnceWith('ls', 5);
  });
});
