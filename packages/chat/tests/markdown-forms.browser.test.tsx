import './markdown.css';
import './setup.ts';
import { Translation } from '@nodaic/ui';
import { beforeEach, describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { cut } from '../src/components/markdown-cut.ts';
import { seenText } from '../src/components/talk-marks.ts';
import { Conversation } from '../src/next.ts';
import { Markdown, markdown } from '../src/markdown.ts';
import { expectNoFaults, setLook } from './setup.ts';

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(900, 700);
});

const lists = {
  steps: '1. **Read it.** All of `a.ts`.\n2. **Write it**, then test.\n3. **Send it.**',
  marks: '- ✅ The build\n- ❌ The **tests**\n- ⚠️ One `page`\n- ⏭️ The phone\n- ✅ The types',
  words:
    '- **High:** a key\n- **Medium — Slow** start\n- **Low**: a word\n- P3: a color\n- **Critical:** data',
  files: '- `src/cache.ts` (+1204 −3): the run\n- `src/a.ts` (+1 −0)\n- `docs/start.md` — new',
  letters: '- **A. Keep it.** Nothing\n- **B. Move it.** One day\n- **C. Remove it.** More',
  dashes: '- **Cache** — keeps the run\n- **`node` tests** – fast',
  facts: '- **Branch:** main\n- **Size**: 14.6 MB → 12.1 MB\n- **Longest name:** 4 min',
};
const runs = [
  '**TL;DR:** It works, and the build needs 12 s.',
  '**Owner:** the group\n\n**State:** 14 MB → 12 MB\n\n**Next release of the tool:** in May',
  '**Before:** 48 s\n**After:** 12 s',
  'Text',
  '**Verified:**\n\n- One\n\n**Not tested:**\n\n- Two',
  '**1. Read it**\nAll of it.\n\n- one\n\n```sh\nls\n```\n\n**2. Write it**\n\nMore\n\n**3. Send it**',
  'Text',
  '6e04270 fix the cache\n91bc3f2 add a test',
];
const filler = 'Each part has some words, so that this text is longer than a page. '.repeat(14);
const names = ['The cache', 'The `node` tests', 'The release', 'What is next'];
const long = (paragraphs: number): string =>
  `# The build\n\n${names.map((name) => `## ${name}\n\n${`${filler}\n\n`.repeat(paragraphs)}`).join('')}`;
const all = [
  runs.join('\n\n'),
  ...Object.values(lists),
  'It has 214 passed, 2 failed, see `a.ts` (+12 −3).',
  '> [!QUESTION]\n> Which one?',
  '> [!BLOCKER]\n> No room.',
].join('\n\nText\n\n');

const list = (): Element => {
  const found = document.querySelector('[data-nd-form]');
  if (!found) throw new Error('No form');
  return found;
};
/** The place of each word in the list */
function places(): number[] {
  const { top, left } = list().getBoundingClientRect();
  const range = document.createRange();
  const texts = document.createTreeWalker(list(), NodeFilter.SHOW_TEXT);
  const found: number[] = [];
  while (texts.nextNode()) {
    range.selectNodeContents(texts.currentNode);
    const box = range.getBoundingClientRect();
    if (texts.currentNode.textContent?.trim()) found.push(box.top - top, box.left - left);
  }
  return found;
}

const boxes = (selector: string): DOMRect[] =>
  [...document.querySelectorAll(selector)].map((one) => one.getBoundingClientRect());

/** Where the value of each pair starts */
const valueStarts = (): number[] =>
  [...document.querySelectorAll('p[data-nd-form=pair]')].map((one) => {
    const range = document.createRange();
    const value = one.childNodes[1];
    if (value instanceof Text) range.setStart(value, 1);
    range.setEndAfter(one.lastChild ?? one);
    return range.getClientRects()[0]?.left ?? 0;
  });

describe.each([760, 340])('at %i px', (width) => {
  test.each(Object.entries(lists))('%s: nothing moves at the end of the text', async (form, text) => {
    await page.viewport(width, 700);
    const { rerender } = await render(<Markdown growing text={text} size="large" />);
    expect(list().getAttribute('data-nd-form')).toBe(form === 'dashes' ? 'facts' : form);
    const { height } = list().getBoundingClientRect();
    const before = places().filter((_, at) => form !== 'marks' || at % 2 === 0);
    await rerender(<Markdown text={text} size="large" />);
    expect(list().hasAttribute('data-nd-growing')).toBe(false);
    expect(list().getBoundingClientRect().height).toBeCloseTo(height, 0);
    // A sign and its icon have different heights in the same place.
    if (form === 'marks') return;
    for (const [at, place] of places().entries()) expect(place).toBeCloseTo(before[at] ?? 0, 0);
  });
});

test('all texts of a list start at one place, also from right to left', async () => {
  await render(
    <div dir="rtl">
      <Markdown text={'1. **اقرأ** كل شيء\n2. **اكتب** ثم اختبر\n3. **أرسل**'} size="large" />
    </div>,
  );
  const right = list().getBoundingClientRect().right;
  const starts = [...list().querySelectorAll('strong')].map(
    (one) => right - one.getBoundingClientRect().right,
  );
  for (const start of starts) expect(start).toBeCloseTo(28, 0);
});

test('a copy has the signs and no count', async () => {
  await render(<Markdown text={lists.marks} />);
  document.getSelection()?.selectAllChildren(document.querySelector('.nd-prose') ?? document.body);
  const copy = document.getSelection()?.toString() ?? '';
  expect(copy).toMatch(/✅\s*The build/);
  expect(copy).not.toContain('2 passed');
  await expect
    .element(page.getByRole('img', { name: '1 failed, 1 warning, 1 skipped, 2 passed' }))
    .toBeVisible();
});

test('a copy says which tasks are done', async () => {
  await render(<Markdown text={'- [x] Read the parser\n- [ ] Write the test'} />);
  document.getSelection()?.selectAllChildren(document.querySelector('.nd-prose') ?? document.body);
  expect(document.getSelection()?.toString()).toMatch(/\[x\] Read the parser\s+\[ \] Write the test/);
  await expect.element(page.getByRole('img', { name: 'Not done' })).toBeVisible();
});

const lineOf = (text: string): DOMRect =>
  page.getByText(text, { exact: true }).element().getBoundingClientRect();
const separators = (): (string | null)[] =>
  [...document.querySelectorAll('.nd-markdown-separator')].map((one) => one.getAttribute('data-text'));
const withoutSpaces = (text: string): string => text.replaceAll(/\s+/g, '');

test('nobody sees the sign after a name, and a copy and the search have it', async () => {
  const text = [
    runs[0],
    lists.words,
    lists.files,
    lists.facts,
    '- [x] ready\n- [ ] open',
    ...runs.slice(1).filter((run) => run.startsWith('**')),
  ].join('\n\nText\n\n');
  await render(<Markdown text={text} size="large" />);
  const gone = [...document.querySelectorAll<HTMLElement>('.nd-markdown-gone')];
  // The summary, five words, two files, three facts, five pairs and two titles
  const signs = gone.map((one) => one.textContent.trim());
  expect(signs.filter((sign) => !sign.startsWith('[')).join('')).toBe('::—::::—'.padEnd(18, ':'));
  expect(signs.filter((sign) => sign.startsWith('['))).toEqual(['[x]', '[ ]']);
  for (const one of gone) expect(one.getBoundingClientRect().width).toBe(0);
  document.getSelection()?.selectAllChildren(document.querySelector('.nd-prose') ?? document.body);
  const copy = withoutSpaces(document.getSelection()?.toString() ?? '');
  for (const part of [
    'High:akey',
    'Medium—Slow',
    'Low:aword',
    'State:14MB',
    'Verified:One',
    '(+1204−3):therun',
  ])
    expect(copy).toContain(part);
  const drawn = [...(document.querySelector('.nd-prose')?.children ?? [])];
  const blocks = cut(text, false).blocks;
  expect(drawn).toHaveLength(blocks.length);
  for (const [at, block] of blocks.entries())
    expect(withoutSpaces(seenText(drawn[at] ?? document.body).text)).toBe(
      withoutSpaces(markdown.words?.(block) ?? ''),
    );
});

test('the mark of a task is a picture and no control', async () => {
  await render(<Markdown text={'- [x] ready\n- [ ] open\n\n1. [ ] later'} size="large" />);
  expect(document.querySelector('input')).toBeNull();
  await expect.element(page.getByRole('img', { name: 'Done', exact: true })).toBeVisible();
  expect(page.getByRole('img', { name: 'Not done' }).elements()).toHaveLength(2);
  const [one = NaN, two = NaN] = [...document.querySelectorAll('ul > li')].map((point) => {
    const range = document.createRange();
    if (point.lastChild) range.selectNodeContents(point.lastChild);
    return range.getBoundingClientRect().left;
  });
  expect(one).toBeCloseTo(two, 0);
  await expectNoFaults();
});

test('the words below the title of a point are as near as its next line', async () => {
  await render(<Markdown text={runs[5] ?? ''} size="large" />);
  const [first, second] = boxes('p[data-nd-form=point]');
  expect(first?.height).toBeCloseTo(50, 0);
  expect(lineOf('More').top).toBeCloseTo(second?.bottom ?? 0, 0);
});

test.each([
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
] as const)('the forms have no fault: %s, %s', async (look, scheme) => {
  setLook(look, scheme);
  await render(
    <div className="markdown-page">
      <Markdown text={all} size="large" />
      <Markdown text={all} size="large" growing />
      <Markdown text={long(1)} size="large" />
    </div>,
  );
  expect(document.querySelectorAll(':is(ol, ul)[data-nd-form]')).toHaveLength(14);
  expect(document.querySelectorAll('.nd-markdown-head').length).toBeGreaterThan(2);
  expect(document.querySelectorAll('p[data-nd-form=point]')).toHaveLength(3);
  await expectNoFaults();
});

describe('the files of a list', () => {
  const text = lists.files;

  test('a large number has separators in the language of the page, and a copy has none', async () => {
    const { rerender } = await render(<Markdown text={text} />);
    expect(separators()).toEqual([',']);
    expect(document.querySelector('.nd-diff-plus')?.textContent).toBe('+1204');
    await rerender(
      <Translation words={{ locale: 'de' }}>
        <Markdown text={`${text}\n\nAll of it (+1234567 −12).`} />
      </Translation>,
    );
    expect(separators()).toEqual(['.', '.', '.']);
    const [number] = boxes('.nd-diff-plus');
    const [room] = boxes('.nd-diff-minus');
    expect(number?.right).toBeLessThanOrEqual(room?.left ?? 0);
  });

  test.each(['ltr', 'rtl'])('have their numbers and bars in columns: %s', async (dir) => {
    await render(
      <div dir={dir}>
        <Markdown text={text} size="large" />
      </div>,
    );
    for (const selector of ['.nd-diff-plus', '.nd-diff-minus', '.nd-markdown-lines svg']) {
      const [one, two] = boxes(selector);
      expect(one?.left).toBeCloseTo(two?.left ?? 0, 0);
      expect(one?.right).toBeCloseTo(two?.right ?? 0, 0);
    }
    const [row] = boxes('[data-nd-form] > li');
    const [bar] = boxes('.nd-markdown-lines svg');
    if (dir === 'ltr') expect(bar?.right).toBeCloseTo(row?.right ?? 0, 0);
    else expect(bar?.left).toBeCloseTo(row?.left ?? 0, 0);
  });

  test('the bar has colors also when React does not draw it, and a copy has the words', async () => {
    await render(<Markdown text={text} />);
    const [path] = document.querySelectorAll('.nd-markdown-lines path');
    expect(path?.namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(path?.getBoundingClientRect().width).toBeGreaterThan(20);
    document.getSelection()?.selectAllChildren(document.querySelector('.nd-prose') ?? document.body);
    expect(document.getSelection()?.toString().replaceAll(/\s+/g, '')).toContain(
      'src/cache.ts(+1204−3):therunsrc/a.ts(+1−0)docs/start.md—new',
    );
  });

  test('a long path does not go below the numbers on a phone', async () => {
    await page.viewport(358, 700);
    await render(
      <Markdown
        size="large"
        text={'- `packages/web/src/components/table-of-all.tsx` (+1204 −38): new\n- `a.ts` (+1 −1)'}
      />,
    );
    const [code] = boxes('li > code');
    const [plus] = boxes('.nd-diff-plus');
    expect(code?.right).toBeLessThanOrEqual((plus?.left ?? 0) + 1);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(358);
  });
});

test('the values of all pairs start at one place', async () => {
  const text = `${runs[1] ?? ''}\n\nText`;
  const { rerender } = await render(<Markdown growing text={text} size="large" />);
  const [first, ...others] = valueStarts();
  expect(others).toHaveLength(2);
  for (const other of others) expect(other).toBeCloseTo(first ?? 0, 0);
  await rerender(<Markdown text={text} size="large" />);
  expect(valueStarts()).toEqual([first, ...others]);
});

test('while a text grows, nothing above the last block moves', async () => {
  const text = `${runs.join('\n\n')}\n\nThe end`;
  const { rerender } = await render(<Markdown growing text="" size="large" />);
  let before: { element: Element; top: number }[] = [];
  for (let end = 1; end <= text.length; end += 3) {
    await rerender(<Markdown growing text={text.slice(0, end)} size="large" />);
    for (const { element, top } of before.slice(0, -1)) {
      expect(element.isConnected).toBe(true);
      expect(element.getBoundingClientRect().top).toBeCloseTo(top, 0);
    }
    before = [...(document.querySelector('.nd-prose')?.children ?? [])].map((element) => ({
      element,
      top: element.getBoundingClientRect().top,
    }));
  }
  expect(document.querySelectorAll('p[data-nd-form=pair]')).toHaveLength(4);
});

test('a colored part of a sentence is as large as its text', async () => {
  await render(<Markdown text="It has 2 passed, 1 failed in `a.ts` (+1 −2)." size="large" />);
  const size = getComputedStyle(document.querySelector('p') ?? document.body).fontSize;
  const parts = [...document.querySelectorAll('p > span')];
  expect(parts).toHaveLength(3);
  for (const part of parts) expect(getComputedStyle(part).fontSize).toBe(size);
});

describe('the index', () => {
  test.each([
    ['a text', 3],
    ['a very long text, of which only a part is on the page', 20],
  ])('goes to a title of %s', async (_, paragraphs) => {
    await render(
      <div className="markdown-box">
        <Markdown text={long(paragraphs)} size="large" />
      </div>,
    );
    const box = document.querySelector('.markdown-box');
    await userEvent.click(page.getByRole('link', { name: 'The release' }));
    const title = page.getByRole('heading', { name: 'The release' }).element();
    expect(document.activeElement).toBe(title);
    expect(title.hasAttribute('data-nd-flash')).toBe(true);
    const top = (box?.getBoundingClientRect().top ?? 0) + 1;
    expect(title.getBoundingClientRect().top - top).toBeLessThan(40);
    expect(title.getBoundingClientRect().top - top).toBeGreaterThan(-2);
    expect(location.hash).toBe('');
  });

  test('is a landmark with a name, and works with a key', async () => {
    await render(<Markdown text={long(1)} size="large" />);
    await expect.element(page.getByRole('navigation', { name: 'Sections' })).toBeVisible();
    page.getByRole('link', { name: 'The cache' }).element().focus();
    await userEvent.keyboard('{Enter}');
    expect(document.activeElement).toBe(page.getByRole('heading', { name: 'The cache' }).element());
  });
});

test('the guess of the height of a form is near the real one', async () => {
  const text = [runs.join('\n\n'), ...Object.values(lists), long(1)]
    .join('\n\nText\n\n')
    .replaceAll('# The build', '**The build**');
  for (const width of [360, 720]) {
    const { unmount } = await render(
      <div className={width < 500 ? 'markdown-narrow' : 'markdown-wide'}>
        <Markdown size="large" text={text} />
      </div>,
    );
    const real = document.querySelector('.nd-prose')?.getBoundingClientRect().height ?? 0;
    const guessed = cut(text, false).blocks.reduce((sum, block) => sum + markdown.guess(block, width), 0);
    expect(guessed / real).toBeGreaterThan(0.85);
    expect(guessed / real).toBeLessThan(1.15);
    await unmount();
  }
});

test('two lines of pairs or of a log keep their places at the end of the text', async () => {
  for (const text of ['**Before:** 48 s\n**After it:** 12 s', '6e04270 fix the cache\n91bc3f2 add `a.ts`']) {
    const { rerender, unmount } = await render(<Markdown growing text={text} size="large" />);
    const [before] = boxes('p');
    expect(before?.height).toBeCloseTo(50, 0);
    await rerender(<Markdown text={text} size="large" />);
    expect(boxes('p')[0]?.height).toBeCloseTo(before?.height ?? 0, 0);
    await unmount();
  }
});

const marked = (): (string | undefined)[] =>
  [...(CSS.highlights.get('nd-same') ?? [])].map((range) =>
    range instanceof Range ? range.startContainer.parentElement?.id || range.toString() : undefined,
  );
const codes = (words: string): ReturnType<typeof page.getByText> => page.getByText(words, { exact: true });

describe('the same code', () => {
  // The oldest browsers have no such marks.
  const hasMarks = typeof Highlight !== 'undefined' && 'highlights' in CSS;
  test.runIf(hasMarks)('has a mark at the other places of its answer, and only there', async () => {
    const text = 'See `a20a1947` and `b1`.\n\n- `a20a1947` is *new*\n\n```txt\na20a1947\n```';
    await render(
      <>
        <Markdown text={text} />
        <Markdown text="Also `a20a1947`" />
      </>,
    );
    const before = document.body.querySelectorAll('*').length;
    await userEvent.hover(codes('a20a1947').first());
    expect(marked()).toEqual(['a20a1947']);
    const [range] = [...(CSS.highlights.get('nd-same') ?? [])];
    expect(range?.startContainer.parentElement?.closest('li')).not.toBeNull();
    expect(document.querySelectorAll('[data-nd-same]')).toHaveLength(1);
    expect(document.body.querySelectorAll('*')).toHaveLength(before);
    await userEvent.hover(codes('b1').first());
    expect(CSS.highlights.has('nd-same')).toBe(false);
    expect(document.querySelector('[data-nd-same]')).toBeNull();
  });

  test.runIf(hasMarks)('has a mark in all blocks of an answer of a conversation', async () => {
    await render(
      <div className="markdown-box">
        <Conversation
          entries={[
            {
              kind: 'answer',
              id: 'one',
              text: 'The `cache.ts`\n\nand `cache.ts`\n\n| `cache.ts` |\n| --- |',
            },
            { kind: 'user', id: 'two', text: 'Why `cache.ts`?' },
          ]}
          format={markdown}
          userFormat={markdown}
        />
      </div>,
    );
    await userEvent.hover(codes('cache.ts').first());
    await expect.poll(marked).toEqual(['cache.ts', 'cache.ts']);
  });
});
