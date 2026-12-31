import './setup.ts';
import { Profiler, type ReactElement } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Markdown,
  markdownWith,
  type LinkSource,
  type MarkdownLink,
  type MarkdownRules,
} from '../src/markdown.ts';
import { setLook } from './setup.ts';

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(900, 700);
});

interface Answers extends LinkSource {
  say: (link: MarkdownLink | null) => void;
  watched: () => number;
}

function answers(kind?: 'file'): Answers {
  let link: MarkdownLink | null | undefined;
  const watchers = new Set<() => void>();
  return {
    kind,
    read: () => link,
    watch: (change) => {
      watchers.add(change);
      return () => void watchers.delete(change);
    },
    say: (next) => {
      link = next;
      for (const change of watchers) change();
    },
    watched: () => watchers.size,
  };
}

const only = (selector: string): Element => {
  const element = document.querySelector(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
};
/** Where the next name starts */
const otherPlace = (): number => only('p > code').getBoundingClientRect().left;
function endOfWords(): number {
  const range = document.createRange();
  range.selectNodeContents(only('p'));
  return range.getBoundingClientRect().right;
}
const text = 'See `src/a.ts`, `b.ts` and !7, and then more words.';
const file: MarkdownLink = { kind: 'file', href: '/files/a' };

/** The elements in which something changed */
function changesIn(root: Element): () => Element[] {
  const changed = new Set<Element>();
  const watcher = new MutationObserver((records) => {
    for (const { target } of records) if (target instanceof Element) changed.add(target);
  });
  watcher.observe(root, { subtree: true, childList: true, characterData: true, attributes: true });
  return () => [...changed];
}

describe('an answer that comes later', () => {
  test('is plain until then, and changes only its own word', async () => {
    const [code, word] = [answers(), answers()];
    const asked = vi.fn<(words: string) => LinkSource | undefined>((words) =>
      words === 'src/a.ts' ? code : undefined,
    );
    const rules: MarkdownRules = { code: asked, words: [{ find: /!\d+/, link: () => word }] };
    await render(<Markdown text={text} rules={rules} />);
    expect([...only('p').children].map(({ tagName, attributes }) => [tagName, attributes.length])).toEqual([
      ['CODE', 0],
      ['CODE', 0],
    ]);
    asked.mockClear();
    const paragraph = only('p');
    const other = only('code:nth-of-type(2)');
    code.say(file);
    await expect.poll(() => document.querySelector('a.nd-file-link')?.textContent).toBe('src/a.ts');
    word.say({ kind: 'link', href: '/merge/7' });
    await expect.poll(() => document.querySelectorAll('a').length).toBe(2);
    word.say(null);
    await expect.poll(() => document.querySelectorAll('a').length).toBe(1);
    expect(only('p')).toBe(paragraph);
    expect(only('code')).toBe(other);
    // The rules did not run again, so the text was not drawn again.
    expect(asked).not.toHaveBeenCalled();
  });

  test('moves no word, if the rule knows that it is a file', async () => {
    const code = answers('file');
    await render(
      <Markdown text={text} rules={{ code: (words) => (words === 'src/a.ts' ? code : undefined) }} />,
    );
    const before = otherPlace();
    expect(document.querySelector('a, button')).toBeNull();
    code.say(file);
    await expect.poll(() => document.querySelector('a.nd-file-link')).not.toBeNull();
    expect(otherPlace()).toBeCloseTo(before, 1);
  });

  test('a link in the color of a link has the width of the words', async () => {
    const [code, word] = [answers(), answers()];
    const rules: MarkdownRules = {
      code: (words) => (words === 'src/a.ts' ? code : undefined),
      words: [{ find: /!\d+/, link: () => word }],
    };
    await render(<Markdown text={text} rules={rules} />);
    const before = endOfWords();
    code.say({ kind: 'link', href: '/a' });
    word.say({ kind: 'link', href: '/7' });
    await expect.poll(() => document.querySelectorAll('a').length).toBe(2);
    expect(Math.abs(endOfWords() - before)).toBeLessThan(0.1);
  });

  test('with an answer from the start, React draws nothing in the block until it changes', async () => {
    const code = answers();
    code.say(file);
    const drawn = vi.fn<() => void>();
    const rules: MarkdownRules = { code: (words) => (words === 'src/a.ts' ? code : undefined) };
    const Page = (): ReactElement => (
      <Profiler id="text" onRender={drawn}>
        <Markdown text={text} rules={rules} />
      </Profiler>
    );
    const { unmount } = await render(<Page />);
    expect(only('a').getAttribute('href')).toBe('/files/a');
    code.say({ ...file, href: '/files/new' });
    await expect.poll(() => only('a').getAttribute('href')).toBe('/files/new');
    const paragraph = only('p');
    const changed = changesIn(only('.nd-prose'));
    code.say({ ...file, href: '/files/newest' });
    await expect.poll(() => only('a').getAttribute('href')).toBe('/files/newest');
    expect(only('p')).toBe(paragraph);
    expect(changed()).toEqual([only('a')]);
    await unmount();
    expect(code.watched()).toBe(0);
    // What changed while nobody watched is there at the next visit.
    code.say(null);
    await render(<Page />);
    expect(document.querySelector('a')).toBeNull();
    expect(only('code').textContent).toBe('src/a.ts');
  });
});

test('a rule knows the entry of its text, also for two entries with the same words', async () => {
  const places: unknown[] = [];
  const format = markdownWith({
    code: (words, { entry }) => {
      places.push(entry);
      return entry === 'one' ? { kind: 'link', href: `/${words}` } : undefined;
    },
    link: (_, words, { entry }) => void places.push(`${words} ${String(entry)}`),
    words: [{ find: /!\d+/, link: ([words], { entry }) => void places.push(`${words} ${String(entry)}`) }],
  });
  const { blocks } = format.cut('`a` [b](/c) !7', false);
  await render(
    <>
      {['one', 'two', undefined].map((entry) =>
        blocks.map((block) => <format.Block key={String(entry)} block={block} about={entry} />),
      )}
    </>,
  );
  expect(places).toEqual(
    ['one', 'two', undefined].flatMap((entry) => [entry, `b ${String(entry)}`, `!7 ${String(entry)}`]),
  );
  expect(document.querySelectorAll('a[href="/a"]')).toHaveLength(1);
});
