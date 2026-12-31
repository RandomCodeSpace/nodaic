import './setup.ts';
import { createTexts } from '@nodaic/ui';
import { Profiler, StrictMode, useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { cut } from '../src/components/markdown-cut.ts';
import { Markdown, markdown, type MarkdownRules } from '../src/markdown.ts';
import { answer, MarkdownPage } from './markdown-page.tsx';
import { expectNoFaults, setLook } from './setup.ts';

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(900, 700);
});

const frame = (): Promise<void> =>
  new Promise((done) => {
    requestAnimationFrame(() => requestAnimationFrame(() => done()));
  });
const prose = (): Element => {
  const element = document.querySelector('.nd-prose');
  if (!element) throw new Error('No text');
  return element;
};

describe('a text that grows', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test('one piece draws one block, and nothing outside', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], now: 10_000 });
    const texts = createTexts();
    const paragraph = 'A sentence with **some** words and `code`, as in an answer. '.repeat(5);
    texts.set('a', `${paragraph}\n\n`.repeat(20));
    const outside = vi.fn<() => void>();
    function Page(): ReactElement {
      outside();
      return <Markdown text={texts.of('a')} />;
    }
    await render(<Page />);
    const root = prose();
    outside.mockClear();
    const changed = new Set<Node>();
    const watcher = new MutationObserver((records) => {
      for (const { target } of records) {
        let at: Node | null = target;
        while (at && at.parentNode !== root) at = at.parentNode;
        changed.add(at ?? root);
      }
    });
    watcher.observe(root, { subtree: true, childList: true, characterData: true, attributes: true });
    for (let piece = 0; piece < 12; piece += 1) {
      texts.append('a', `${piece === 0 ? 'The last ' : ''}word ${String(piece)} `);
      await vi.advanceTimersByTimeAsync(400);
    }
    expect(root.children).toHaveLength(21);
    expect(root.lastElementChild?.textContent).toMatch(/^The last word 0 .* word 11$/);
    // The root gets the new paragraph.
    expect([...changed].every((node) => node === root || node === root.lastElementChild)).toBe(true);
    expect(outside).not.toHaveBeenCalled();
    watcher.disconnect();
  });

  test('a complete block keeps its elements to the end', async () => {
    const texts = createTexts();
    await render(<Markdown text={texts.of('a')} />);
    texts.append('a', 'One\n\n- two\n- three\n\n');
    await expect.poll(() => prose().children.length).toBe(2);
    const [first, second] = prose().children;
    texts.append('a', 'Four\n\nSee [1].\n\n[1]: https://example.com');
    texts.end('a');
    await expect.poll(() => document.querySelector('a')?.href).toBe('https://example.com/');
    expect([...prose().children].slice(0, 2)).toEqual([first, second]);
  });
});

const box = (): Element => {
  const element = document.querySelector('.markdown-box');
  if (!element) throw new Error('No box');
  return element;
};

/** 500 KB */
const long = Array.from(
  { length: 1700 },
  (_, at) =>
    `## Part ${String(at)}\n\nThe build of \`src/app.ts\` takes **${String(at)} seconds** and [the log](https://example.com/${String(at)}) ` +
    'says why. It is a normal sentence with some words, and then one more.\n\n- one\n- two with `code`\n  - three\n\n' +
    `\`\`\`ts\nconst a = ${String(at)};\n\nexport default a;\n\`\`\`\n\n| File | Lines |\n| --- | ---: |\n| a.ts | ${String(at)} |\n\n`,
).join('');

const inView = (): string => {
  const view = box().getBoundingClientRect();
  const titles = [...box().querySelectorAll('h2')];
  return titles.find((title) => title.getBoundingClientRect().bottom > view.top)?.textContent ?? '';
};

describe('a text of 500 KB', () => {
  test('has only the blocks near the view, at each place', async () => {
    await render(
      <div className="markdown-box">
        <Markdown text={long} />
      </div>,
    );
    await frame();
    expect(prose().children.length).toBeLessThan(60);
    const full = box().scrollHeight;
    // 1,700 parts have about 370 pixels each.
    expect(full / 1700).toBeGreaterThan(300);
    for (const part of [0.5, 1, 0.25, 0]) {
      box().scrollTop = part * full;
      const distance = (): number => Math.abs(Number(inView().slice(5) || Infinity) - part * 1700);
      await expect.poll(distance).toBeLessThan(170);
      expect(prose().children.length).toBeLessThan(80);
    }
    expect(prose().textContent).toMatch(/^Part 0/);
  });

  test('no word moves while a person scrolls up through blocks that come', async () => {
    await render(
      <div className="markdown-box">
        <Markdown text={long} />
      </div>,
    );
    box().scrollTop = 200_000;
    await frame();
    await frame();
    let worst = 0;
    for (let step = 0; step < 40; step += 1) {
      const title = [...box().querySelectorAll('h2')].find(
        (one) => one.getBoundingClientRect().top > box().getBoundingClientRect().top,
      );
      const before = title?.getBoundingClientRect().top ?? 0;
      box().scrollTop -= 100;
      await frame();
      if (title?.isConnected)
        worst = Math.max(worst, Math.abs(title.getBoundingClientRect().top - before - 100));
    }
    expect(worst).toBeLessThan(2);
  });

  test('in the page itself, for a print and with a selection', async () => {
    await render(<Markdown text={long.slice(0, 40_000)} />);
    await frame();
    const few = prose().children.length;
    expect(few).toBeLessThan(80);
    const first = document.querySelector('h2');
    if (!first) throw new Error('No title');
    document.getSelection()?.selectAllChildren(first);
    window.scrollTo(0, 20_000);
    await expect.poll(() => prose().children.length).toBeGreaterThan(few);
    expect(first.isConnected).toBe(true);
    document.getSelection()?.removeAllRanges();
    window.dispatchEvent(new Event('beforeprint'));
    expect(prose().children.length).toBeGreaterThan(600);
    window.scrollTo(0, 0);
  });

  test('a mark finds its footnote that is not on the page yet', async () => {
    await render(<Markdown text={`See[^1].\n\n${'A line.\n\n'.repeat(400)}[^1]: The note`} />);
    await frame();
    expect(prose().textContent).not.toContain('The note');
    await userEvent.click(page.getByRole('link', { name: 'Note 1' }));
    await expect.poll(() => document.activeElement?.textContent).toContain('The note');
    expect(location.hash).toBe('');
    await userEvent.click(page.getByRole('link', { name: 'Back to note 1 in the text' }));
    expect(document.activeElement?.textContent).toBe('1');
  });
});

test('code gets its colors, and a formula its form, without a change of the policy', async () => {
  await render(<MarkdownPage />);
  await expect.poll(() => document.querySelectorAll('[data-kind=keyword]').length).toBeGreaterThan(5);
  await expect.poll(() => document.querySelectorAll('math').length).toBe(2);
  // A script gives the bars of a table their length, and the policy permits that.
  expect(document.querySelectorAll('.nd-prose [style]:not([data-nd-share])')).toHaveLength(0);
  expect(document.querySelector('.nd-code-tokens')?.textContent).toMatch(/^\/\/ The time[^]*start;\n}$/);
  const [inLine, block] = document.querySelectorAll('math');
  expect(inLine?.getAttribute('display')).not.toBe('block');
  expect(block?.getAttribute('display')).toBe('block');
  // Few elements: a line of the text stays as high as the others.
  expect(block?.getBoundingClientRect().height).toBeGreaterThan(30);
  expect(document.querySelector('.katex-error')).toBeNull();
  await expectNoFaults();
});

test('a formula with a fault, and an open one, show their source', async () => {
  const { rerender } = await render(<Markdown growing text={'$$\n\\frac{1'} />);
  expect(prose().textContent).toBe('\\frac{1');
  await rerender(<Markdown text={'$$\n\\frac{1\n$$\n\n$$x$$'} />);
  await expect.poll(() => document.querySelectorAll('math').length).toBe(1);
  expect(prose().textContent).toContain('\\frac{1');
  await rerender(<Markdown text={'$$\n\\frac{1}{2}\n$$\n\n$$x$$'} />);
  await expect.poll(() => document.querySelectorAll('math').length).toBe(2);
});

test('open code has no colors, and gets them at its end', async () => {
  const { rerender } = await render(<Markdown growing text={'```js\nconst a = 1;\nconst b'} />);
  await frame();
  expect(document.querySelector('[data-kind]')).toBeNull();
  await rerender(<Markdown growing text={'```js\nconst a = 1;\nconst b;\n```'} />);
  await expect.poll(() => document.querySelectorAll('[data-kind=keyword]').length).toBe(2);
});

test('a press on a link of a rule runs its function, and a press with Ctrl does not', async () => {
  const opened = vi.fn<(path: string) => void>();
  const rules: MarkdownRules = {
    code: (path) => ({ kind: 'file', onOpen: () => opened(path) }),
    link: (path) => ({ kind: 'link', href: path, onOpen: () => opened(path) }),
  };
  await render(<Markdown text="`a/b.ts` and [c](#c)" rules={rules} />);
  await userEvent.click(page.getByRole('button', { name: 'a/b.ts' }));
  await userEvent.click(page.getByRole('link', { name: 'c' }));
  expect(opened.mock.calls).toEqual([['a/b.ts'], ['#c']]);
  expect(location.hash).toBe('');
  document
    .querySelector('a')
    ?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
  expect(opened).toHaveBeenCalledTimes(2);
});

test('new rules of the page draw the text again, and nothing else does', async () => {
  const code = vi.fn<() => undefined>();
  const rules: MarkdownRules = { code };
  function Page(): ReactElement {
    const [count, setCount] = useState(0);
    return (
      <>
        <button type="button" onClick={() => setCount(count + 1)}>
          {count}
        </button>
        <Markdown text="`a` and `b`" rules={rules} />
      </>
    );
  }
  await render(<Page />);
  expect(code).toHaveBeenCalledTimes(2);
  await userEvent.click(page.getByRole('button', { name: '0' }));
  expect(code).toHaveBeenCalledTimes(2);
});

const sum = (all: number[]): number => all.reduce((a, b) => a + b, 0);

test('the guess of a height is near the real one', async () => {
  const text = `${answer}\n\n${long.slice(0, 1500)}`;
  const { blocks } = cut(text, false);
  for (const width of [360, 720]) {
    const { unmount } = await render(
      <div className={width < 500 ? 'markdown-narrow' : 'markdown-wide'}>
        <Markdown size="large" text={text} />
      </div>,
    );
    await expect.poll(() => document.querySelectorAll('math').length).toBe(2);
    const places = [...prose().children].map((child) => child.getBoundingClientRect().top);
    expect(places).toHaveLength(blocks.length);
    places.push(prose().getBoundingClientRect().bottom);
    const guessed = blocks.map((block) => Math.round(markdown.guess(block, width)));
    const real = blocks.map((_, at) => Math.round((places[at + 1] ?? 0) - (places[at] ?? 0)));
    if (import.meta.env['VITE_GUESS'])
      console.info(
        width,
        blocks.map(({ kind }, at) => `${kind} ${String(guessed[at])} ${String(real[at])}`).join('\n'),
      );
    expect(sum(guessed) / sum(real)).toBeGreaterThan(0.85);
    expect(sum(guessed) / sum(real)).toBeLessThan(1.15);
    await unmount();
  }
});

test('works in strict mode, and each block is one element', async () => {
  const drawn = vi.fn<() => void>();
  await render(
    <StrictMode>
      <Profiler id="text" onRender={drawn}>
        <Markdown text={answer} />
      </Profiler>
    </StrictMode>,
  );
  expect(prose().children).toHaveLength(markdown.cut(answer, false).blocks.length);
});

test('a block of code with the language `math` is the same formula as between `$$`', async () => {
  await render(<Markdown text={'```math\n\\frac{a}{b}\n```\n\n$$\n\\frac{a}{b}\n$$'} />);
  await expect.poll(() => document.querySelectorAll('math').length).toBe(2);
  const [one, two] = document.querySelectorAll('math');
  expect(one?.isEqualNode(two ?? null)).toBe(true);
});

/** The first and the last row of an element with something in it, in pixels of the page */
async function inkOf(host: Element): Promise<readonly [top: number, bottom: number]> {
  const picture: unknown = await page.screenshot({ element: page.elementLocator(host), save: false });
  const image = new Image();
  image.src = `data:image/png;base64,${String(picture)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const pen = canvas.getContext('2d');
  pen?.drawImage(image, 0, 0);
  const { data } = pen?.getImageData(0, 0, image.width, image.height) ?? { data: [] };
  const rows: number[] = [];
  for (let at = 0; at < data.length; at += 4)
    if (Math.abs((data[at] ?? 0) - (data[0] ?? 0)) > 24) rows.push(Math.floor(at / 4 / image.width));
  return [rows[0] ?? 0, rows.at(-1) ?? 0];
}

/** Where the formulas and the paragraphs start */
const places = () =>
  [...document.querySelectorAll('math > *'), ...prose().querySelectorAll('p')].map(
    (part) => part.getBoundingClientRect().top,
  );

/** A formula in a block, and one in a line */
const twice = (formula: string) => `$$\n${formula}\n$$\n\nText \\[${formula}\\] text`;

/** The stop for the Tab key of each of them */
const stops = () =>
  [...document.querySelectorAll('.nd-markdown-wide')].map((each) => each.getAttribute('tabindex'));

describe('a formula in a block', () => {
  test.each([
    ['a fraction', '\\frac{a}{b}'],
    ['a sum', '\\sum_{i=0}^{n} i'],
    ['a root', '\\sqrt{\\frac{a+b}{c}}'],
    ['a matrix', '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}'],
    ['an integral', '\\int_{0}^{\\infty} e^{-x^2} dx'],
  ])('is not cut, and moves no text: %s', async (_, formula) => {
    const { container } = await render(
      <div className="markdown-page">
        <Markdown
          size="large"
          text={`Above\n\n$$\n${formula}\n$$\n\n\`\`\`math\n${formula}\n\`\`\`\n\nBelow`}
        />
      </div>,
    );
    await expect.poll(() => document.querySelectorAll('math').length).toBe(2);
    const boxes = [...document.querySelectorAll<HTMLElement>('math, .nd-markdown-wide')];
    const now = places();
    // An own style wins against each layer.
    for (const each of boxes) each.style.cssText = 'margin-block: 0 !important; padding-block: 0 !important';
    expect(now).toEqual(places());
    for (const each of boxes) each.style.cssText = '';
    for (const place of document.querySelectorAll('.nd-markdown-math')) {
      const others = [...prose().querySelectorAll<HTMLElement>(':scope > *')].filter(
        (part) => part !== place,
      );
      for (const other of others) other.style.display = 'none';
      const shown = await inkOf(container);
      for (const each of boxes) each.style.cssText = 'overflow: visible !important';
      expect(shown).toEqual(await inkOf(container));
      for (const each of boxes) each.style.cssText = '';
      for (const other of others) other.style.display = '';
    }
  });

  test('that is very wide scrolls in its own box, and not the page, and the keyboard can scroll it', async () => {
    const wide = `${'a_1 + \\frac{b}{c} + '.repeat(60)}z`;
    const { rerender } = await render(<Markdown size="large" text={twice(wide)} />);
    await expect.poll(stops).toEqual(['0', '0']);
    const end = document.documentElement.clientWidth;
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(end);
    for (const each of document.querySelectorAll('.nd-markdown-wide')) {
      each.scrollLeft = 200;
      expect(each.scrollLeft).toBe(200);
      expect(each.getBoundingClientRect().right).toBeLessThanOrEqual(end);
    }
    await expectNoFaults();
    await rerender(<Markdown size="large" text={twice('\\sqrt{\\frac{a}{b}}')} />);
    await expect.poll(stops).toEqual([null, null]);
    await rerender(<Markdown size="large" text={twice(`${wide} + y`)} />);
    await expect.poll(stops).toEqual(['0', '0']);
  });
});
