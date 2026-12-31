import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { cut, type MarkdownBlock } from '../src/components/markdown-cut.ts';
import { Markdown, markdown, markdownWith, type MarkdownForms } from '../src/markdown.ts';

const html = (text: string, forms?: MarkdownForms, growing = false): string =>
  renderToStaticMarkup(
    <Markdown text={text} growing={growing} {...(forms !== undefined && { rules: { forms } })} />,
  );
const formIn = (text: string, forms?: MarkdownForms, growing = false): string | undefined =>
  /data-nd-form="(\w+)"/.exec(html(text, forms, growing))?.[1];
const wordsOf = (markup: string): string =>
  markup
    .replaceAll(/<[^>]+>/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim();

const steps = '1. **Read it.** All of it.\n2. **Write it**, then test.\n3. **Send it.**';
const checks = '- ✅ The build\n- ❌ The **tests**\n- ⚠️ One `page`\n- ⏭️ The phone\n- ✅ The types';
const levels = '- **High:** a key\n- **Medium — Slow** start\n- **Low**: a word\n- P3: a color';
const facts = '- **Branch:** main\n- **Size**: 14.6 MB → 12.1 MB\n- **Time:** 4 min';
const filler = 'Each part has some words, so that this text is longer than a page. '.repeat(16);
const long = (title: string, names: readonly string[]): string =>
  `${title}${names.map((name) => `## ${name}\n\n${filler}`).join('\n\n')}`;
const names = ['The cache', 'The `node` tests', 'The [release](https://example.com)', 'What is next'];

const failedIn = (text: string): string[] =>
  [...html(text).matchAll(/nd-markdown-failed nd">([^<]*)/g)].map(([, words = '']) => words);

const partsOf = (text: string): string[] =>
  [...html(text).matchAll(/<a href="#md-part-[^"]*" aria-label="([^"]*)"/g)].map(([, name = '']) => name);

const kindsOf = (blocks: readonly MarkdownBlock[]): string[] => blocks.map(({ kind }) => kind);

describe('the form of a list', () => {
  test.each([
    ['steps', steps],
    ['marks', checks],
    ['marks', '- ✓ One\n- ✗ Two'],
    ['words', levels],
    ['words', '- passed: the first\n- Failed: the second'],
    ['facts', facts],
  ])('%s: %j', (form, text) => {
    expect(formIn(text)).toBe(form);
  });

  test.each([
    ['one point', '1. **Read it.** All of it.'],
    ['points without bold words', '1. **Read it.**\n2. Write it.'],
    ['a list that starts later', '3. **Read it.**\n4. **Write it.**'],
    ['a point without a sign', '- ✅ The build\n- The tests'],
    ['signs and words', '- ✅ The build\n- failed: the tests'],
    ['tasks', '- [x] **A:** one\n- [ ] **B:** two'],
    ['a word that only starts like a state', '- Passed the tests\n- Failed the others'],
    ['times', '- **09:12:** It starts\n- **09:20:** It ends'],
    ['names without a value', '- **Branch:**\n- **Time:**'],
    ['bold words without a colon', '- **Branch** main\n- **Time** 4 min'],
    ['a different language', '- fehlgeschlagen: eins\n- bestanden: zwei'],
    ['a name of an object', '- constructor: one\n- valueOf: two'],
  ])('no form for %s', (_, text) => {
    expect(formIn(text)).toBeUndefined();
  });

  test('the count names what needs a look first, from five points on', () => {
    expect(html(checks)).toContain('aria-label="1 failed, 1 warning, 1 skipped, 2 passed"');
    expect(html(levels)).not.toContain('nd-markdown-counts');
  });

  test('a list that grows has its form, and gets its colors at the end', () => {
    for (const [text, form] of [
      [steps, 'steps'],
      [checks, 'marks'],
      [facts, 'facts'],
    ] as const) {
      // From the second point on, each piece of the text has the form.
      const second = text.indexOf('\n', text.indexOf('\n') + 1);
      for (let end = second; end <= text.length; end += 1)
        if (!/\n(?:\d|\d\.|-) ?\*{0,2}[^*]*$/.test(text.slice(0, end)))
          expect([text.slice(0, end), formIn(text.slice(0, end), undefined, true)]).toEqual([
            text.slice(0, end),
            form,
          ]);
    }
    expect(html(checks, undefined, true)).not.toMatch(/data-tone="(?!neutral)/);
    expect(html(checks)).toMatch(/data-tone="danger"/);
  });
});

test('no form changes the words of a text', () => {
  for (const text of [
    steps,
    checks,
    levels,
    facts,
    'It has 214 passed, 2 failed and `a.ts` (+12 −3).',
    `**It works.** ${filler}`,
  ]) {
    const all = { lead: true };
    // The label of the count is an attribute, so it is not here.
    expect(wordsOf(html(text, all)).replaceAll(' ', '')).toBe(wordsOf(html(text, false)).replaceAll(' ', ''));
    const blocks = cut(text, false).blocks;
    const words = blocks.map((block) => markdown.words?.(block)).join(' ');
    expect(words.replaceAll(/\s+/g, '')).toBe(wordsOf(html(text, all)).replaceAll(' ', ''));
  }
});

describe('forms in a sentence', () => {
  test('colors what failed in a report', () => {
    expect(failedIn('It has 214 passed, 2 failed and 3 skipped.')).toEqual(['2 failed']);
    expect(failedIn('- 1,204 passed\n- 12 passed, 3 errors')).toEqual(['3 errors']);
    expect(failedIn('Now 216 passed, 0 failed.')).toEqual([]);
    // One number alone, a number of a thing, and code are no report.
    expect(failedIn('We had 2 failed runs.')).toEqual([]);
    expect(failedIn('Job 12 failed, and pipeline 7 passed.')).toEqual([]);
    expect(failedIn('`2 failed` and `3 passed`')).toEqual([]);
  });

  test('colors added and removed lines', () => {
    expect(html('`a.ts` (+12 −3) and `b.ts` (+1/-1)')).toContain(
      '(<span class="nd-markdown-number nd-diff-plus nd">+12</span> <span class="nd-markdown-number nd-diff-minus nd">−3</span>)',
    );
    expect(html('It is (+12) or (+a −3).')).not.toContain('nd-diff');
  });

  test('a change of an amount shows what is true now', () => {
    expect(html(facts)).toContain('<del>14.6 MB</del> → <strong>12.1 MB</strong>');
    expect(html('- **Way:** home → work\n- **Size:** 12 s → 4 MB')).not.toContain('<del>');
  });
});

test('an application can switch each form off', () => {
  const all: readonly (readonly [keyof Exclude<MarkdownForms, false>, string, RegExp])[] = [
    ['steps', steps, /data-nd-form/],
    ['marks', checks, /data-nd-form|nd-markdown-counts/],
    ['facts', facts, /data-nd-form/],
    ['changes', facts, /<del>/],
    ['lines', '`a` (+1 −2)', /nd-diff/],
    ['results', '2 passed, 1 failed', /nd-markdown-failed/],
    ['index', long('', names), /data-nd-index|md-part/],
    ['lead', `**It works.** ${filler.repeat(9)}`, /nd-markdown-lead/],
  ];
  for (const [form, text, sign] of all) {
    expect(html(text, { [form]: true })).toMatch(sign);
    expect(html(text, { [form]: false })).not.toMatch(sign);
    expect(html(text, false)).not.toMatch(sign);
    expect(sign.test(html(text))).toBe(form !== 'lead');
  }
});

test('an unknown sign of a note stays a text, and a question and a blocker have a title', () => {
  expect(html('> [!QUESTION]\n> Which one?')).toMatch(/data-tone="info".*Question.*Which one\?/s);
  expect(html('> [!blocker]\n> No room.')).toMatch(/data-tone="attention".*Blocker.*No room\./s);
  expect(html('> [!OTHER]\n> Text')).toContain('[!OTHER]');
});

describe('the index of a long text', () => {
  const shown = ['The cache', 'The node tests', 'The release', 'What is next'];

  test('names the titles below the one of the text', () => {
    expect(partsOf(long('# The build\n\n', names))).toEqual(shown);
    expect(partsOf(long('', names))).toEqual(shown);
    // With the title of the text, three more are four.
    expect(partsOf(long('# The build\n\n', names.slice(1)))).toEqual(shown.slice(1));
    // A smaller title is not in it.
    expect(partsOf(long('# The build\n\n', [...names, 'More\n\n### Small']))).toEqual([...shown, 'More']);
  });

  test.each([
    ['few titles', long('', names.slice(1))],
    ['a short text', names.map((name) => `## ${name}\n\nWords`).join('\n\n')],
    [
      'too many titles',
      long(
        '',
        Array.from({ length: 60 }, (_, at) => `Part ${String(at)}`),
      ),
    ],
    ['titles in code', `\`\`\`md\n${long('', names)}\n\`\`\``],
  ])('is not there for %s', (_, text) => {
    expect(partsOf(text)).toEqual([]);
  });

  test('each link has its title, and no title is two times in the words', () => {
    const text = long('# The build\n\n', names);
    const markup = html(text);
    for (const [, id = ''] of markup.matchAll(/href="#(md-part-[^"]*)"/g))
      expect(markup.split(`id="${id}"`)).toHaveLength(2);
    expect(wordsOf(markup)).toBe(wordsOf(html(text, false)));
  });

  test('a text that grew on the page gets none, so nothing moves', () => {
    const text = long('# The build\n\n', names);
    const grown = cut(text, false, cut(text, true, cut(text.slice(0, 500), true)));
    expect(kindsOf(grown.blocks)).not.toContain('index');
    expect(kindsOf(cut(`${text}\n\nMore`, false, grown).blocks)).not.toContain('index');
    expect(kindsOf(cut(text, false).blocks)[0]).toBe('index');
    expect(kindsOf(cut(text, false, cut('Something else', true)).blocks)[0]).toBe('index');
  });

  test('the blocks stay the same objects when the text gets more', () => {
    const text = `${long('', names)}\n\n`;
    const one = cut(text, false);
    const two = cut(`${text}The end`, false, one);
    expect(two.blocks.slice(1, -1).every((block, at) => block === one.blocks[at + 1])).toBe(true);
  });

  test('`forms` of a format takes it away before the cut', () => {
    const { blocks } = markdownWith({ forms: { index: false } }).cut(long('', names), false);
    expect(blocks).toHaveLength(8);
    expect(markdown.cut(long('', names), false).blocks).toHaveLength(9);
  });
});

test.each([
  ['numbers of a report', `${'1,'.repeat(50_000)} passed 1 failed`],
  ['spaces in a report', `1 passed 2${' \t\n'.repeat(30_000)}failed`],
  ['small reports', '1 failed 2 passed '.repeat(3000)],
  ['starts of a change of lines', '(+1 '.repeat(30_000)],
  ['changes of lines', '(+1234567'.repeat(15_000)],
  ['arrows', `- **A:** ${'1 → '.repeat(10_000)}\n- **B:** 1 → 2`],
  ['letters in a name', `- **${'a'.repeat(100_000)}:** b\n- **b:** c`],
  ['signs in a point', `- ${'✅'.repeat(50_000)}\n- ✅ a`],
  ['titles', '# a\n'.repeat(3000)],
])('draws the forms of a text with many %s in less than two seconds', (_, text) => {
  const start = performance.now();
  html(text, { lead: true });
  html(text, { lead: true }, true);
  expect(performance.now() - start).toBeLessThan(2000);
});
