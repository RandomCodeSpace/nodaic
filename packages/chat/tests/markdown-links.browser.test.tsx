import './markdown.css';
import './setup.ts';
import { ViewerPlace } from '@nodaic/ui';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Markdown, MarkdownProvider, markdownWith, type MarkdownRules } from '../src/markdown.ts';
import { expectNoFaults, setLook } from './setup.ts';

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(900, 700);
});

const picture = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"><rect width="80" height="40"/></svg>')}`;

test('a word in bold can be a target, and in it nothing else is', async () => {
  const rules: MarkdownRules = {
    bold: (words) => (words.startsWith('Agent') ? { kind: 'link', href: '/agent' } : undefined),
    code: () => ({ kind: 'link', href: '/code' }),
  };
  await render(<Markdown text="**Agent `one`** and **two `three`**" rules={rules} />);
  expect([...document.querySelectorAll('a')].map(({ textContent }) => textContent)).toEqual([
    'Agent one',
    'three',
  ]);
  expect(document.querySelectorAll('strong')).toHaveLength(2);
  const [first, second] = [...document.querySelectorAll('strong')].map(
    (one) => getComputedStyle(one).fontWeight,
  );
  expect(first).toBe(second);
});

describe('a word with more targets', () => {
  const opened = vi.fn<(path: string, from?: Element) => void>();
  afterEach(() => void opened.mockClear());
  const rules: MarkdownRules = {
    code: (words) => ({
      kind: 'file',
      label: words,
      choices: ['web', 'cli'].map((folder) => ({
        label: `${folder}/${words}`,
        onOpen: (from) => opened(`${folder}/${words}`, from),
      })),
      choicesLabel: 'Files with this name',
    }),
    words: [
      {
        find: /build/,
        link: () => ({ kind: 'link', choices: [{ label: 'Log', href: '#log' }, { label: 'Nothing' }] }),
      },
    ],
  };

  test.each([
    ['the page', (text: ReactNode) => <MarkdownProvider rules={rules}>{text}</MarkdownProvider>],
    ['the word alone', (text: ReactNode) => text],
  ])('opens a list of %s, with the mouse and with a key', async (name, around) => {
    const text = 'See `a.ts`, `b.ts` and the build.';
    const { Block, cut } = markdownWith(rules);
    const [block] = cut(text, false).blocks;
    if (!block) throw new Error('No block');
    await render(around(name === 'the page' ? <Markdown text={text} /> : <Block block={block} />));
    expect(document.querySelector('[role=menu]')).toBeNull();
    await userEvent.click(page.getByRole('button', { name: 'a.ts' }));
    await expect.element(page.getByRole('menu')).toBeVisible();
    await expect.element(page.getByText('Files with this name')).toBeVisible();
    await expectNoFaults();
    await userEvent.click(page.getByRole('menuitem', { name: 'cli/a.ts' }));
    // The list is gone, so the focus can only come back to the word.
    expect(opened.mock.calls).toEqual([['cli/a.ts', page.getByRole('button', { name: 'a.ts' }).element()]]);
    const build = page.getByRole('button', { name: 'build' });
    build.element().focus();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('menuitem', { name: 'Log' })).toHaveFocus();
    expect(document.querySelectorAll('[role=menu]')).toHaveLength(1);
    await userEvent.keyboard('{Escape}');
    await expect.element(build).toHaveFocus();
  });
});

test('one tip for all words asks for its facts only when it opens', async () => {
  const facts = vi.fn<(words: string) => ReactNode>((words) => (
    <>
      <b>{words}</b> open
    </>
  ));
  const rules: MarkdownRules = {
    words: [
      { find: /!\d+/, link: ([words]) => ({ kind: 'link', href: `/${words}`, tip: () => facts(words) }) },
    ],
    code: (words) => ({ kind: 'file', href: `/${words}`, tip: `src/${words}` }),
  };
  await render(<Markdown text="See !7, !8 and `a.ts`." rules={rules} />);
  expect(document.querySelector('.nd-file-link')?.getAttribute('title')).toBe('src/a.ts');
  expect(facts).not.toHaveBeenCalled();
  await userEvent.hover(page.getByRole('link', { name: '!8' }));
  await expect.element(page.getByRole('tooltip')).toHaveTextContent('!8 open');
  expect(facts.mock.calls.every(([words]) => words === '!8')).toBe(true);
  await expect.element(page.getByRole('link', { name: '!8' })).toHaveAccessibleDescription('!8 open');
  await expectNoFaults();
});

test('a mark stands before a name that is no link, in the same line', async () => {
  const icon = <svg width="14" height="14" viewBox="0 0 1 1" aria-hidden="true" />;
  await render(
    <div className="markdown-small">
      <Markdown
        text="Some more words for Tool A and more."
        rules={{ words: [{ find: /Tool A/, link: () => ({ kind: 'link', icon }) }] }}
      />
    </div>,
  );
  expect(document.querySelector('a, [role=button], button')).toBeNull();
  const name = document.querySelector('.nd-markdown-line');
  expect(name?.textContent).toBe('Tool A');
  const mark = document.querySelector('.nd-markdown-line svg')?.getBoundingClientRect();
  const last = [...(name?.getClientRects() ?? [])].at(-1);
  expect(mark?.width).toBeCloseTo(14, 0);
  expect(mark?.right).toBeLessThan(last?.right ?? 0);
  expect(mark?.top).toBeLessThan(last?.bottom ?? 0);
});

test.each([
  ['a text', false],
  ['a text that grew', true],
])('a press gives the element of its word: %s', async (_, growing) => {
  const from: Element[] = [];
  const onOpen = (element: Element): void => void from.push(element);
  const rules: MarkdownRules = {
    code: () => ({ kind: 'file', onOpen }),
    link: () => ({ kind: 'link', href: '/a', onOpen }),
  };
  const text = 'See `a.ts` and [**the** report](a), and more';
  const { rerender } = await render(<Markdown text={text} rules={rules} growing={growing} />);
  await rerender(<Markdown text={text} rules={rules} />);
  await userEvent.click(page.getByRole('button', { name: 'a.ts' }));
  await userEvent.click(page.getByText('the', { exact: true }));
  page.getByRole('link', { name: 'the report' }).element().focus();
  await userEvent.keyboard('{Enter}');
  const link = document.querySelector('a[href="/a"]');
  expect(from).toEqual([document.querySelector('button.nd-file-link'), link, link]);
});

test('a mark in the place of a word is as high as the text, and the word is there for a copy and a screen reader', async () => {
  const icon = <svg width="14" height="14" viewBox="0 0 1 1" />;
  const word: MarkdownRules = {
    words: [
      { find: /Tool A/, link: () => ({ kind: 'link', icon, iconOnly: true, href: '/tool' }) },
      { find: /Tool B/, link: () => ({ kind: 'link', icon, iconOnly: true }) },
    ],
  };
  const text = 'With Tool A and Tool B today.';
  await render(
    <>
      <Markdown text={text} rules={word} />
      <Markdown text={text} />
    </>,
  );
  const [one, two] = [...document.querySelectorAll('p')];
  expect(one?.getBoundingClientRect().height).toBeCloseTo(two?.getBoundingClientRect().height ?? 0, 0);
  for (const gone of document.querySelectorAll('.nd-markdown-gone'))
    expect(gone.getBoundingClientRect().width).toBe(0);
  await expect.element(page.getByRole('link', { name: 'Tool A' })).toBeVisible();
  document.getSelection()?.selectAllChildren(one ?? document.body);
  expect(document.getSelection()?.toString().trim()).toBe(text);
  await expectNoFaults();
});

const chart = (address: string): string => `![A chart](${address})`;

const lines = (): (string | null)[] => [...document.querySelectorAll('p')].map((one) => one.textContent);

describe('a picture', () => {
  test('of an unknown server loads when a person asks, and stays', async () => {
    const rules: MarkdownRules = { image: (_, alt) => ({ src: `${picture}#${alt}`, asks: true }) };
    const { unmount } = await render(<Markdown text={chart('https://example.com/a.png')} rules={rules} />);
    expect(document.querySelector('img')).toBeNull();
    await expectNoFaults();
    await userEvent.click(page.getByText('Load image'));
    await expect.poll(() => document.querySelector('img')?.naturalWidth).toBe(80);
    expect(document.querySelector('img')?.getAttribute('referrerpolicy')).toBe('no-referrer');
    await unmount();
    await render(<Markdown text={chart('https://example.com/a.png')} rules={rules} />);
    expect(document.querySelector('img')).not.toBeNull();
  });

  test('that does not load is one short line', async () => {
    await render(
      <Markdown text={chart('docs/a.png')} rules={{ image: () => 'data:image/png;base64,AAAA' }} />,
    );
    await expect.poll(() => document.querySelector('p')?.textContent).toBe('A chart docs/a.png is not there');
    expect(document.querySelector('p')?.getBoundingClientRect().height).toBeLessThan(30);
    await expectNoFaults();
  });

  test('that is not there says the path of the application, also without a try to load it', async () => {
    const rules: MarkdownRules = {
      image: (address) =>
        address.endsWith('a.png') ? { path: 'docs/a.png' } : { src: 'data:,', path: 'docs/b.png' },
    };
    await render(
      <>
        <Markdown text={chart('file:///home/a/docs/a.png')} rules={rules} />
        <Markdown text={chart('/home/a/docs/b.png')} rules={rules} />
        <Markdown text={`[See ${chart('a.png')}](/c)`} rules={rules} />
      </>,
    );
    expect(lines()[0]).toBe('A chart docs/a.png is not there');
    await expect.poll(() => lines()[1]).toBe('A chart docs/b.png is not there');
    expect(lines()[2]).toBe('See A chart');
    expect(document.querySelector('img')).toBeNull();
    await expectNoFaults();
  });

  test('says its natural size one time, and with it the next drawing has its height from the start', async () => {
    const sizes = new Map<string, { width: number; height: number }>();
    const onSize = vi.fn<(size: { width: number; height: number }) => void>((size) => {
      sizes.set(picture, size);
    });
    const rules: MarkdownRules = { image: () => ({ src: picture, ...sizes.get(picture), onSize }) };
    const { rerender, unmount } = await render(<Markdown text={chart('a')} rules={rules} />);
    await expect.poll(() => onSize.mock.calls).toEqual([[{ width: 80, height: 40 }]]);
    await rerender(<Markdown text={chart('a')} rules={rules} />);
    expect(onSize).toHaveBeenCalledOnce();
    await unmount();
    await render(<Markdown text={chart('a')} rules={rules} />);
    expect(document.querySelector('img')?.getBoundingClientRect().height).toBeCloseTo(40, 0);
  });

  test('has its name, its facts and its download in the head of the view', async () => {
    const file = { fileName: 'sales.png', facts: '47 KB', download: '/files/sales.png' };
    await render(
      <ViewerPlace>
        <Markdown text={chart('a')} rules={{ image: () => ({ src: picture, ...file }) }} />
      </ViewerPlace>,
    );
    await userEvent.click(page.getByRole('button', { name: 'A chart' }));
    await expect.element(page.getByRole('heading', { name: 'sales.png' })).toBeVisible();
    await expect.element(page.getByText('80 × 40, 47 KB')).toBeVisible();
    await expect.element(page.getByRole('link', { name: 'Download' })).toHaveAttribute('href', file.download);
    await expectNoFaults();
  });

  test('takes the size that the rule gives back after `onSize` at once', async () => {
    const sizes = new Map<string, { width: number; height: number }>();
    const src = `${picture}#dense`;
    // A screenshot of a dense screen has two pixels for each one of the page.
    const rules: MarkdownRules = {
      image: () => ({
        src,
        ...sizes.get(src),
        onSize: ({ width, height }) => sizes.set(src, { width: width / 2, height: height / 2 }),
      }),
    };
    await render(<Markdown text={`Words ${chart('a')} and words`} rules={rules} />);
    await expect.poll(() => document.querySelector('img')?.getBoundingClientRect().width).toBe(40);
  });

  test('opens the original from its window, or what the application opens', async () => {
    const onOpen = vi.fn<(from: Element) => void>();
    const { rerender } = await render(
      <Markdown text={chart('a')} rules={{ image: () => ({ src: picture, original: '/files/a.png' }) }} />,
    );
    await userEvent.click(page.getByRole('button', { name: 'A chart' }));
    const link = page.getByRole('link', { name: 'Open original' });
    await expect.element(link).toHaveAttribute('href', '/files/a.png');
    await expectNoFaults();
    await userEvent.keyboard('{Escape}');
    await rerender(<Markdown text={chart('a')} rules={{ image: () => ({ src: picture, onOpen }) }} />);
    await userEvent.click(page.getByRole('button', { name: 'A chart' }));
    expect(onOpen.mock.calls).toEqual([[page.getByRole('button', { name: 'A chart' }).element()]]);
    expect(document.querySelector('[role=dialog]')).toBeNull();
  });
});
