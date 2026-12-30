import type { ReactElement, ReactNode } from 'react';
import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { CodeBlock, type CodeToken } from '../src/index.ts';
import { expectNoFaults } from './setup.ts';

function Room({ width, children }: { width: number; children: ReactNode }): ReactElement {
  const size = (element: HTMLElement | null): void => {
    if (element) element.style.inlineSize = `${String(width)}px`;
  };
  return <div ref={size}>{children}</div>;
}

function box(): HTMLElement {
  const element = document.querySelector<HTMLElement>('.nd-code-block pre');
  if (!element) throw new Error('No code');
  return element;
}

/** The words at the end of each line on the screen. */
function linesOnScreen(text: string): string[] {
  const walker = document.createTreeWalker(box(), NodeFilter.SHOW_TEXT);
  const lines = new Map<number, string>();
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode())
    for (let at = 0; at < (node.textContent ?? '').length; at += 1) {
      range.setStart(node, at);
      range.setEnd(node, at + 1);
      const { top, width } = range.getBoundingClientRect();
      if (width > 0) lines.set(Math.round(top), (lines.get(Math.round(top)) ?? '') + range.toString());
    }
  expect([...lines.values()].join('').replaceAll(/\s/g, '')).toBe(text.replaceAll(/\s/g, ''));
  return [...lines.values()].map((line) => line.trim());
}

test('a long line breaks only at a space, also inside of the tokens of one word', async () => {
  const text = 'git push --force-with-lease origin feat/one-two-three && rm -rf ./dist/some-folder';
  for (const code of [
    text,
    [
      text
        .split(/(?=[-/])/)
        .map((part, at): CodeToken => (at % 2 ? { text: part, kind: 'name' } : { text: part })),
    ],
  ]) {
    for (const width of [180, 220, 260, 300]) {
      const screen = await render(
        <Room width={width}>
          <CodeBlock wrap copy="none" code={code} />
        </Room>,
      );
      const words = new Set(text.split(' '));
      for (const line of linesOnScreen(text))
        for (const word of line.split(/\s+/)) expect(words).toContain(word);
      await screen.unmount();
    }
  }
});

test('a word that is longer than the block scrolls', async () => {
  await render(
    <Room width={200}>
      <CodeBlock wrap copy="none" code={`curl https://example.com/${'a-long-path/'.repeat(8)}`} />
    </Room>,
  );
  expect(box().scrollWidth).toBeGreaterThan(box().clientWidth);
});

test('the block is a stop for the Tab key only while it scrolls', async () => {
  const code = 'const size = 12; // the size of one part';
  const screen = await render(
    <Room width={600}>
      <CodeBlock code={code} copy="none" />
    </Room>,
  );
  await expect.poll(() => box().tabIndex).toBe(-1);
  await screen.rerender(
    <Room width={160}>
      <CodeBlock code={code} copy="none" />
    </Room>,
  );
  await expect.poll(() => box().tabIndex).toBe(0);
  await expectNoFaults();
  await userEvent.tab();
  await expect.poll(() => document.activeElement).toBe(box());
});

test('the copy button shows at the pointer or the focus, and copies a different text', async () => {
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
  await render(
    <>
      <CodeBlock copy="hover" variant="quiet" code="$ pnpm check" copyText="pnpm check" />
      <p>Text</p>
    </>,
  );
  await page.getByText('Text', { exact: true }).hover();
  const corner = document.querySelector('.nd-code-corner');
  if (!corner) throw new Error('No button');
  expect(document.querySelector('.nd-code-head')).toBeNull();
  // A test on a touch screen always shows it.
  if (matchMedia('(hover: hover)').matches) expect(getComputedStyle(corner).opacity).toBe('0');
  await userEvent.tab();
  expect(getComputedStyle(corner).opacity).toBe('1');
  await userEvent.keyboard('{Enter}');
  expect(write).toHaveBeenCalledWith('pnpm check');
  await expect.element(page.getByRole('status')).toHaveTextContent('Copied');
  write.mockRestore();
});

test('a long text is few elements, and new lines change only the last part', async () => {
  const lines = Array.from({ length: 450 }, (_, at) => `line ${String(at)}`);
  const screen = await render(<CodeBlock code={lines.join('\n')} />);
  const parts = [...document.querySelectorAll('.nd-code-part')];
  expect(parts).toHaveLength(5);
  const height = box().scrollHeight;
  const changed = new Set<Node>();
  const watch = new MutationObserver((records) => {
    for (const { target } of records) changed.add(target);
  });
  watch.observe(box(), { subtree: true, childList: true, characterData: true });
  await screen.rerender(<CodeBlock code={[...lines, 'the last line'].join('\n')} />);
  await Promise.resolve();
  for (const { target } of watch.takeRecords()) changed.add(target);
  watch.disconnect();
  expect([...changed].every((node) => parts[4]?.contains(node))).toBe(true);
  expect(changed.size).toBe(1);
  // 1 line more, so no line was lost between two parts.
  expect(box().scrollHeight - height).toBeCloseTo(height / 451, -1);
});

test('a kind has a color, and a line of tokens keeps its elements', async () => {
  const first: CodeToken[] = [
    { text: 'const', kind: 'keyword' },
    { text: ' size = ' },
    { text: '12', kind: 'number' },
  ];
  const screen = await render(<CodeBlock height="small" code={[first]} />);
  const keyword = document.querySelector('[data-kind="keyword"]');
  const number = document.querySelector('[data-kind="number"]');
  if (!keyword || !number) throw new Error('No token');
  expect(getComputedStyle(keyword).color).not.toBe(getComputedStyle(box()).color);
  expect(getComputedStyle(keyword).color).not.toBe(getComputedStyle(number).color);
  await screen.rerender(
    <CodeBlock height="small" code={[first, ...Array.from({ length: 40 }, () => first)]} />,
  );
  expect(document.querySelector('[data-kind="keyword"]')).toBe(keyword);
  expect(box().scrollHeight).toBeGreaterThan(box().clientHeight);
});

test('an output breaks a long word, so that nothing scrolls to the side', async () => {
  await render(
    <Room width={200}>
      <CodeBlock wrap="anywhere" copyLabel="Copy the output" code={`sha256 ${'0a1b2c3d'.repeat(8)}`} />
    </Room>,
  );
  expect(box().scrollWidth).toBe(box().clientWidth);
  await expect.element(page.getByRole('button', { name: 'Copy the output' })).toBeVisible();
});

const log = (count: number): string =>
  Array.from({ length: count }, (_, at) => `line ${String(at)}`).join('\n');

test('an output that grows stays at its end until the reader goes up', async () => {
  const rest = (): number => box().scrollHeight - box().scrollTop - box().clientHeight;
  const screen = await render(<CodeBlock follow height="small" code={log(40)} />);
  expect(rest()).toBeLessThan(2);
  await screen.rerender(<CodeBlock follow height="small" code={log(80)} />);
  expect(rest()).toBeLessThan(2);
  box().scrollTop = 100;
  await screen.rerender(<CodeBlock follow height="small" code={log(120)} />);
  expect(box().scrollTop).toBe(100);
  box().scrollTop = box().scrollHeight;
  await screen.rerender(<CodeBlock follow height="small" code={log(160)} />);
  expect(rest()).toBeLessThan(2);
});

test('a soft edge shows that there is more', async () => {
  const lines = Array.from({ length: 60 }, (_, at) => `line ${String(at)}`).join('\n');
  const screen = await render(<CodeBlock height="small" code={lines} />);
  if (!CSS.supports('animation-timeline: scroll()')) return;
  const edge = (name: string): number =>
    Number.parseFloat(getComputedStyle(box()).getPropertyValue(`--nd-fade-${name}`));
  await expect.poll(() => edge('end')).toBeGreaterThan(24);
  expect(edge('start')).toBe(0);
  box().scrollTop = box().scrollHeight;
  await expect.poll(() => edge('end')).toBe(0);
  expect(edge('start')).toBeGreaterThan(24);
  // A browser can keep the last value when the text becomes short.
  await screen.rerender(<CodeBlock height="small" code="one line" />);
  await expect.poll(() => [edge('start'), edge('end')]).toEqual([0, 0]);
});

test('the code has the name of the title, of the label, or "Code"', async () => {
  const screen = await render(<CodeBlock code="ls" />);
  await expect.element(screen.getByRole('group', { name: 'Code', exact: true })).toBeVisible();
  await screen.rerender(<CodeBlock code="ls" label="The command" />);
  await expect.element(screen.getByRole('group', { name: 'The command' })).toBeVisible();
  // Nobody sees it, and there is no line above the code.
  await expect.element(screen.getByText('The command')).not.toBeInTheDocument();
  expect(document.querySelector('.nd-code-head')).toBeNull();
  await screen.rerender(<CodeBlock code="ls" title="Command" />);
  await expect.element(screen.getByRole('group', { name: 'Command' })).toBeVisible();
});
