import './markdown.css';
import './setup.ts';
import { beforeEach, describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { cut } from '../src/components/markdown-cut.ts';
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
  facts: '- **Branch:** main\n- **Size**: 14.6 MB → 12.1 MB\n- **Longest name:** 4 min',
};
const filler = 'Each part has some words, so that this text is longer than a page. '.repeat(14);
const names = ['The cache', 'The `node` tests', 'The release', 'What is next'];
const long = (paragraphs: number): string =>
  `# The build\n\n${names.map((name) => `## ${name}\n\n${`${filler}\n\n`.repeat(paragraphs)}`).join('')}`;
const all = [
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

describe.each([760, 340])('at %i px', (width) => {
  test.each(Object.entries(lists))('%s: nothing moves at the end of the text', async (form, text) => {
    await page.viewport(width, 700);
    const { rerender } = await render(<Markdown growing text={text} size="large" />);
    expect(list().getAttribute('data-nd-form')).toBe(form);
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
  expect(document.querySelectorAll('[data-nd-form]')).toHaveLength(8);
  await expectNoFaults();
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
  const text = [...Object.values(lists), long(1)]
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
