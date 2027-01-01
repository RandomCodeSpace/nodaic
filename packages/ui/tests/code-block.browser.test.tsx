import type { ReactElement, ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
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

/** The place of the first letter of each line on the screen, without the line numbers. */
function startsOnScreen(): { left: number; top: number }[] {
  const walker = document.createTreeWalker(box(), NodeFilter.SHOW_TEXT);
  const starts = new Map<number, { left: number; top: number }>();
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement?.closest('.nd-line-number')) continue;
    for (let at = 0; at < (node.textContent ?? '').length; at += 1) {
      range.setStart(node, at);
      range.setEnd(node, at + 1);
      const { top, left, width } = range.getBoundingClientRect();
      const first = starts.get(Math.round(top));
      if (width > 0 && range.toString().trim() && (!first || left < first.left))
        starts.set(Math.round(top), { left: Math.round(left), top });
    }
  }
  return [...starts.values()];
}

test.each(['panel', 'quiet'] as const)(
  'with line numbers, a line that wraps goes on below its code: %s',
  async (variant) => {
    const line = 'git commit -m "keep the room for the copy button"';
    for (const lines of [3, 100]) {
      const screen = await render(
        <Room width={260}>
          <CodeBlock wrap lineNumbers variant={variant} code={Array(lines).fill(line).join('\n')} />
        </Room>,
      );
      const starts = startsOnScreen();
      expect(starts.length).toBeGreaterThan(lines);
      expect(new Set(starts.map(({ left }) => left)).size).toBe(1);
      expect(box().scrollWidth).toBeLessThanOrEqual(box().clientWidth);
      await screen.unmount();
    }
  },
);

test.each(['panel', 'quiet'] as const)(
  'the button covers no letters of the second line: %s',
  async (variant) => {
    await render(
      <Room width={420}>
        <CodeBlock wrap variant={variant} code={'one two three four '.repeat(12)} />
      </Room>,
    );
    const button = document.querySelector('.nd-code-corner')?.getBoundingClientRect();
    const [, second] = startsOnScreen();
    // Above the letters, a line has a free space of more than 3 px.
    expect((button?.bottom ?? 100) - (second?.top ?? 0)).toBeLessThan(2);
  },
);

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
  const icon = document.querySelector('.nd-code-corner .nd-icon');
  if (!icon) throw new Error('No button');
  expect(document.querySelector('.nd-code-head')).toBeNull();
  // A test on a touch screen always shows it.
  if (matchMedia('(hover: hover)').matches) expect(getComputedStyle(icon).visibility).toBe('hidden');
  await userEvent.tab();
  expect(getComputedStyle(icon).visibility).toBe('visible');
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

test.each([false, true])(
  'a long text has all its line breaks, also an empty line at the end of a part (wrap %s)',
  async (wrap) => {
    // Lines 100 and 101 are at the two sides of the first break, and line 200 is the last one of its part.
    const lines = Array.from({ length: 250 }, (_, at) =>
      [99, 199, 200].includes(at) ? '' : `line ${String(at + 1)}`,
    );
    const screen = await render(<CodeBlock code={lines.map(() => 'word').join('\n')} wrap={wrap} />);
    const height = (): number => box().querySelector('code')?.getBoundingClientRect().height ?? 0;
    const full = height();
    await screen.rerender(<CodeBlock code={lines.join('\n')} wrap={wrap} />);
    expect(box().textContent).toBe(lines.join('\n'));
    expect(height()).toBeCloseTo(full, 0);
    // What a person copies with a selection
    const range = document.createRange();
    range.selectNodeContents(box());
    const selection = getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    expect(selection?.toString().trimEnd()).toBe(lines.join('\n'));
  },
);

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

/** How many lines a person cannot see. */
const hiddenLines = (element = box()): number =>
  Math.max(0, element.scrollHeight - element.clientHeight) /
  Number.parseFloat(getComputedStyle(element).lineHeight);

test.each([
  ['small', 14],
  ['medium', 23],
  ['large', 39],
] as const)('a text that is a little higher than %s shows complete', async (height, most) => {
  const screen = await render(<CodeBlock height={height} code={log(most)} />);
  expect(hiddenLines()).toBe(0);
  // A line break at the end is no line, and a long line needs a scroll bar.
  await screen.rerender(<CodeBlock height={height} code={`${log(most - 1)}${'x'.repeat(4000)}\n`} />);
  expect(hiddenLines()).toBe(0);
  await screen.rerender(<CodeBlock height={height} lineNumbers title="A log" code={log(most)} />);
  expect(hiddenLines()).toBe(0);
  for (const more of [1, 2, 20]) {
    await screen.rerender(<CodeBlock height={height} code={log(most + more)} />);
    expect(hiddenLines()).toBeGreaterThan(5.5);
  }
});

test('the server decides the same as the browser', () => {
  expect(renderToString(<CodeBlock height="medium" code={log(23)} />)).not.toContain('data-cut');
  expect(renderToString(<CodeBlock height="medium" code={log(24)} />)).toContain('data-cut="sure"');
  // Few letters cannot be too high, also if they wrap in a narrow place.
  expect(renderToString(<CodeBlock height="medium" wrap code={'short\n'.repeat(5)} />)).not.toContain(
    'data-cut',
  );
});

test.each(['anywhere', true] as const)(
  'a text that wraps (%s) has its real height before it shows',
  async (wrap) => {
    const screen = await render(
      <Room width={300}>
        <CodeBlock height="small" wrap={wrap} code={'word '.repeat(80)} />
      </Room>,
    );
    let [complete, cut] = [0, 0];
    for (let count = 40; count <= 160; count += 4) {
      await screen.rerender(
        <Room width={300}>
          <CodeBlock height="small" wrap={wrap} code={'word '.repeat(count)} />
        </Room>,
      );
      if (hiddenLines() === 0) complete++;
      else {
        cut++;
        expect(hiddenLines()).toBeGreaterThan(5);
      }
    }
    expect(Math.min(complete, cut)).toBeGreaterThan(3);
  },
);

const placeOf = (line: number): DOMRect => {
  const text = document.querySelector('.nd-code-part')?.firstChild;
  if (!text) throw new Error('There is no text.');
  const range = document.createRange();
  const start = log(line).length + 1;
  range.setStart(text, start);
  range.setEnd(text, start + 4);
  return range.getBoundingClientRect();
};
const high = (size: number) => (element: HTMLElement | null) => {
  if (element) element.style.blockSize = `${String(size)}px`;
};
const inLongPage = (count: number, after = 0): ReactElement => {
  return (
    <>
      <div ref={high(2000)} />
      <CodeBlock height="medium" code={log(count)} />
      <div ref={high(after)} />
    </>
  );
};

test('a text that grows over the limit changes its height one time', async () => {
  const screen = await render(inLongPage(10));
  const heights: number[] = [];
  for (let count = 11; count <= 40; count++) {
    await screen.rerender(inLongPage(count));
    heights.push(box().clientHeight);
  }
  expect(heights.filter((height, at) => height < (heights[at - 1] ?? 0))).toHaveLength(1);
  // The person is at the start of the page, so nothing scrolled.
  expect(box().scrollTop).toBe(0);
});

test.each([
  ['at the end of the page', 0],
  ['with more below it', 900],
])('the last lines stay in view when the text becomes too high, %s', async (_, after) => {
  await page.viewport(700, 400);
  const screen = await render(inLongPage(23, after));
  window.scrollBy(0, box().getBoundingClientRect().bottom - innerHeight + 10);
  const before = placeOf(20).top;
  expect(box().getBoundingClientRect().top).toBeLessThan(0);
  await screen.rerender(inLongPage(24, after));
  const [line, edge] = [placeOf(20), box().getBoundingClientRect()];
  expect(line.top).toBeGreaterThanOrEqual(Math.max(0, edge.top));
  expect(line.bottom).toBeLessThanOrEqual(edge.bottom);
  // The browser moves the page only at its end.
  if (after === 0) expect(Math.abs(line.top - before)).toBeLessThan(24);
});

test('an output that follows goes on to its end when it becomes too high', async () => {
  const screen = await render(<CodeBlock follow height="medium" code={log(20)} />);
  for (const count of [23, 24, 30, 60]) {
    await screen.rerender(<CodeBlock follow height="medium" code={log(count)} />);
    expect(box().scrollHeight - box().scrollTop - box().clientHeight).toBeLessThan(2);
  }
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

test.each(['ltr', 'rtl'])(
  'lines that wrap give the button room only in the first line, in a page %s',
  async (dir) => {
    const part = (code: string): ReactElement => (
      <div dir={dir}>
        <Room width={296}>
          <CodeBlock code={code} wrap="anywhere" />
        </Room>
      </div>
    );
    const { container, rerender } = await render(part('a '.repeat(120)));
    const corner = container.querySelector('.nd-code-corner')?.getBoundingClientRect() ?? new DOMRect();
    const linesNow = (): DOMRect[] => {
      const range = document.createRange();
      range.selectNodeContents(container.querySelector('.nd-code-part') ?? document.body);
      return [...range.getClientRects()].filter(({ width }) => width > 20);
    };
    const lines = linesNow();
    expect(lines.length).toBeGreaterThan(3);
    expect(lines[0]?.right).toBeLessThanOrEqual(corner.left);
    expect(lines[1]?.right).toBeGreaterThan(corner.left + 8);
    expect(lines[1]?.top).toBeGreaterThanOrEqual(corner.bottom - 3);
    // Firefox starts a word that is longer than a line below the button.
    await rerender(part('abcdefgh'.repeat(30)));
    const long = linesNow();
    expect(long.length).toBeGreaterThan(3);
    expect(long.filter(({ right, top }) => right > corner.left && top < corner.bottom - 3)).toEqual([]);
  },
);
