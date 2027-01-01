import './setup.ts';
import '../src/looks/paper-fonts.css';
import '../src/looks/transit-fonts.css';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { ShellBlock, type ShellEntry } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

const entries: readonly ShellEntry[] = [
  { command: 'git status --short', output: ' M src/total.ts\n?? src/total.test.ts\n' },
  { command: 'cd src &&\n  ls -la', output: 'total.ts' },
  { command: 'git add src' },
];

const find = (part: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(part);
  if (!element) throw new Error(`No ${part}`);
  return element;
};
const all = (part: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(part)];
const scroll = (): HTMLElement => find('.nd-shell-scroll');
/** The place of the first letter. */
const startOf = (element: HTMLElement): number => {
  const range = document.createRange();
  range.selectNodeContents(element);
  return range.getClientRects()[0]?.left ?? 0;
};
const lines = (count: number): string =>
  Array.from({ length: count }, (_, at) => `line ${String(at + 1)}`).join('\n');
const grows = (count: number, running = true): ReactElement => (
  <ShellBlock
    height="small"
    follow
    running={running}
    entries={[{ command: 'ls' }, { command: 'copy', output: lines(count) }]}
  />
);
/** The lines that have no room. */
const hidden = (): number => (scroll().scrollHeight - scroll().clientHeight) / 21;
const isAtEnd = (): boolean => scroll().scrollTop + scroll().clientHeight >= scroll().scrollHeight - 1;

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(800, 700);
});

test('is a list of commands, and the output starts at the line of the command', async () => {
  await render(<ShellBlock label="The check" entries={entries} />);
  await expect.element(page.getByRole('list', { name: 'The check' })).toBeVisible();
  expect(all('li')).toHaveLength(3);
  const starts = [...all('.nd-shell-command'), ...all('.nd-shell-output .nd-code-part')].map(startOf);
  // The letters of ` M` start after a space.
  for (const start of starts) expect(start).toBeCloseTo(starts[0] ?? 0, 0);
  // The line break at the end of an output is no line.
  expect(find('.nd-shell-output').textContent).toBe(' M src/total.ts\n?? src/total.test.ts');
  expect(all('.nd-shell-output')).toHaveLength(2);
  // The command has the same letters as its output.
  const [command, output] = [find('.nd-shell-command code'), find('.nd-shell-output .nd-code-part')].map(
    (part) => getComputedStyle(part),
  );
  expect(command?.fontFamily).toBe(output?.fontFamily);
  expect(command?.lineHeight).toBe(output?.lineHeight);
});

test('the codes of a terminal do not show', async () => {
  const output = '\u001B[32m10 %\r\u001B[1m100 %\u001B[0m\nready\n';
  await render(<ShellBlock entries={[{ command: 'copy', output }]} />);
  expect(find('.nd-shell-output').textContent).toBe('100 %\nready');
});

test('a button copies its command without the `$` and without the output', async () => {
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  await render(<ShellBlock entries={entries} />);
  await page
    .getByRole('button', { name: /^Copy the command / })
    .nth(1)
    .click();
  expect(write).toHaveBeenCalledExactlyOnceWith('cd src &&\n  ls -la');
  write.mockRestore();
});

test('one button copies all commands, without the output and without the sign before them', async () => {
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  const screen = await render(<ShellBlock copyAll entries={entries} />);
  await page.getByRole('button', { name: 'Copy all commands' }).click();
  expect(write).toHaveBeenCalledExactlyOnceWith('git status --short\ncd src &&\n  ls -la\ngit add src');
  write.mockRestore();
  await expectNoFaults();
  // One command has its own button.
  await screen.rerender(<ShellBlock copyAll entries={entries.slice(0, 1)} />);
  expect(find('.nd-shell-block').querySelector('.nd-shell-foot')).toBeNull();
});

test('the button is always there, is quiet without the pointer, and never lies on a letter', async () => {
  await render(
    <div>
      <button type="button">Before</button>
      <ShellBlock entries={[{ command: 'word '.repeat(80) }, ...entries]} />
    </div>,
  );
  const [ink, dim] = ['ink', 'dim'].map((name) => {
    const probe = document.createElement('i');
    probe.style.color = `var(--nd-${name})`;
    document.body.append(probe);
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  });
  const colors = (): string[] => all('.nd-shell-copy').map((one) => getComputedStyle(one).color);
  await userEvent.hover(page.getByRole('button', { name: 'Before' }));
  expect(colors()).toEqual([dim, dim, dim, dim]);
  await userEvent.hover(page.elementLocator(all('.nd-shell-entry')[1] ?? document.body));
  expect(colors()).toEqual([dim, ink, dim, dim]);
  await userEvent.hover(page.getByRole('button', { name: 'Before' }));
  const range = document.createRange();
  range.selectNodeContents(find('.nd-shell-command'));
  const button = find('.nd-shell-copy').getBoundingClientRect();
  for (const { right } of range.getClientRects()) expect(right).toBeLessThanOrEqual(button.left);
});

test('long words break, and nothing scrolls to the side', async () => {
  await page.viewport(390, 700);
  const word = `/home/${'folder/'.repeat(40)}`;
  await render(<ShellBlock entries={[{ command: `ls ${word}`, output: word }]} />);
  expect(scroll().scrollWidth).toBe(scroll().clientWidth);
  for (const part of all('.nd-shell-command, .nd-shell-output'))
    expect(part.scrollWidth).toBeLessThanOrEqual(part.clientWidth);
});

describe('a run', () => {
  test('nothing moves when it ends, and a screen reader hears that it runs', async () => {
    const screen = await render(<ShellBlock running entries={entries} />);
    await expect.element(page.getByRole('img', { name: 'The command runs' })).toBeVisible();
    expect(all('.nd-shell-run')).toHaveLength(1);
    const before = all('.nd-shell-command').map((one) => JSON.stringify(one.getBoundingClientRect()));
    const { height } = find('.nd-shell-block').getBoundingClientRect();
    await screen.rerender(<ShellBlock entries={entries} />);
    expect(all('.nd-shell-run')).toHaveLength(0);
    expect(all('.nd-shell-command').map((one) => JSON.stringify(one.getBoundingClientRect()))).toEqual(
      before,
    );
    expect(find('.nd-shell-block').getBoundingClientRect().height).toBe(height);
  });

  test('follows the output, and stays where the reader scrolled up', async () => {
    const screen = await render(grows(30));
    expect(isAtEnd()).toBe(true);
    await screen.rerender(grows(60));
    expect(isAtEnd()).toBe(true);
    scroll().scrollTop = 40;
    await screen.rerender(grows(90));
    expect(scroll().scrollTop).toBe(40);
    scroll().scrollTop = scroll().scrollHeight;
    await screen.rerender(grows(95, false));
    expect(isAtEnd()).toBe(true);
    await expect.poll(() => scroll().tabIndex).toBe(0);
  });

  test('a session that is a little too high shows complete', async () => {
    let [complete, cut] = [0, 0];
    const screen = await render(grows(2));
    for (let count = 3; count <= 24; count++) {
      await screen.rerender(grows(count));
      if (hidden() < 0.1) complete++;
      else {
        cut++;
        expect(hidden()).toBeGreaterThan(5.5);
        expect(isAtEnd()).toBe(true);
      }
    }
    expect(Math.min(complete, cut)).toBeGreaterThan(5);
  });

  test('only the last part of an output draws again', async () => {
    const screen = await render(grows(250));
    const parts = all('.nd-shell-output .nd-code-part');
    expect(parts).toHaveLength(3);
    const changed: Node[] = [];
    const watch = new MutationObserver((list) => changed.push(...list.map(({ target }) => target)));
    watch.observe(scroll(), { subtree: true, childList: true, characterData: true });
    await screen.rerender(grows(260));
    await new Promise((done) => {
      requestAnimationFrame(done);
    });
    watch.disconnect();
    expect(changed.length).toBeGreaterThan(0);
    for (const node of changed) expect(parts[2]?.contains(node)).toBe(true);
  });
});

test.each([
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
] as const)('has no fault for people who use a screen reader or a keyboard: %s %s', async (look, scheme) => {
  setLook(look, scheme);
  await render(
    <ShellBlock running height="small" entries={[...entries, { command: 'a', output: lines(30) }]} />,
  );
  await expectNoFaults();
  if (import.meta.env['VITE_SHOTS']) {
    await page.viewport(700, 420);
    await document.fonts.ready;
    await page.screenshot({ path: `__screenshots__/shell-${look}-${scheme}.png` });
  }
});
