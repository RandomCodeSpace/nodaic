import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { cut, type MarkdownBlock, type MarkdownCut } from '../src/components/markdown-cut.ts';
import { withoutFormulas } from '../src/components/markdown-tree.ts';
import {
  Markdown,
  markdown,
  MarkdownTranslation,
  markdownWith,
  type MarkdownForms,
  type MarkdownWords,
} from '../src/markdown.ts';
import { timeOf } from '../../ui/tests/time.ts';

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
const dashes = '- **Cache** — keeps the run\n- **`node` tests** – `ok` now\n- **Size** — 14 MB → 12 MB';
const dashPairs = '**Cache** — keeps the run\n\n**Server** – reads it';
const files =
  '- `src/cache.ts` (+12 −3): keeps the run\n- `src/index.ts` (+1204 −0)\n- `docs/start.md` — new words';
const letters = '- **A. Keep it.** Nothing\n- **B — Move it.** One day\n- **C** Remove it';
const pairs = '**Owner:** the group\n\n**State**: 14 → 12\n\n**Next release:** in May';
const pairLines = '**Before:** 48 s\n**After:** 12 s';
const heads = '**Verified:**\n\n- One\n\n**Not tested**:\n\n1. Two';
const points =
  '**1. Read it**\nAll of it.\n\n- one\n\n```sh\nls\n```\n\n**2. Write it**\n\nMore\n\n**3. Send it**\n\nThe end';
const log = '6e04270 fix the cache\n91bc3f2 add `a.test` and *more*\n1764 server.go';
const filler = 'Each part has some words, so that this text is longer than a page. '.repeat(16);
const long = (title: string, names: readonly string[]): string =>
  `${title}${names.map((name) => `## ${name}\n\n${filler}`).join('\n\n')}`;
const names = ['The cache', 'The `node` tests', 'The [release](https://example.com)', 'What is next'];

const failedIn = (text: string): string[] =>
  [...html(text).matchAll(/nd-markdown-failed nd">([^<]*)/g)].map(([, words = '']) => words);

/** The lines of a paragraph that grows */
const linesShown = (text: string): number => (html(text, undefined, true).match(/<br\/>/g) ?? []).length + 1;
const withoutSpaces = (text: string): string => text.replaceAll(/\s+/g, '');
const withoutSigns = (text: string): string => text.replaceAll(/[\s*`]/g, '');

const partsOf = (text: string): string[] =>
  [...html(text).matchAll(/<a href="#md-part-[^"]*" aria-label="([^"]*)"/g)].map(([, name = '']) => name);

const kindsOf = (blocks: readonly MarkdownBlock[]): string[] => blocks.map(({ kind }) => kind);

const differenceIn = (value: string): string | undefined =>
  /nd-markdown-difference nd" data-text="([^"]*)"/.exec(html(`- **A name:** ${value}\n- **Other:** a`))?.[1];

const formsOf = (blocks: readonly MarkdownBlock[] = []): unknown =>
  blocks.map(({ text, form, names: room }) => [text, form, room]);

const countShown = (text: string): number => cut(text, true).blocks.length;

describe('the form of a list', () => {
  test.each([
    ['steps', steps],
    ['marks', checks],
    ['marks', '- ✓ One\n- ✗ Two'],
    ['words', levels],
    ['words', '- passed: the first\n- Failed: the second'],
    ['words', '- Critical: the first\n- Warning: the second\n- Low: the third'],
    ['facts', facts],
    ['facts', dashes],
    ['words', '- **High** — a key\n- **Low** — a word'],
    ['files', files],
    ['files', '- `go.mod`\n- `src/app.ts:12-20` is long\n- `docs/`'],
    ['files', '- `feat/cache` (+1 −2)\n- `feat/table` (+3 −0)'],
    ['letters', letters],
    ['letters', '- **A** one\n- **B** two'],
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
    ['a hyphen after bold words', '- **Branch** - main\n- **Time** - 4 min'],
    ['a dash without a space', '- **Branch**—main\n- **Time** —4 min'],
    ['a dash without a value', '- **Branch** —\n- **Time** —'],
    ['a dash later in the sentence', '- **Branch** is new — good\n- **Time** is short — good'],
    ['a time before a dash', '- **09:12** — It starts\n- **09:20** — It ends'],
    ['names of functions', '- `list.add` adds\n- `list.remove` removes'],
    ['branches', '- `feat/cache` is new\n- `feat/table` is old'],
    ['addresses of a server', '- `/users/:id` reads\n- `/users/list.json?a=1 b` lists'],
    ['hosts', '- `api.example.com` answers\n- `https://example.com/a.html` too'],
    ['a file and a word', '- `src/a.ts` is new\n- `build` runs'],
    ['a file later in the sentence', '- See `src/a.ts`\n- See `src/b.ts`'],
    ['letters in a different order', '- **B. One** a\n- **A. Two** b'],
    ['letters that start later', '- **B. One** a\n- **C. Two** b'],
    ['one word with a letter', '- **A** cat\n- **Book** two'],
    ['words that start with a letter', '- **A cat** sleeps\n- **Big dogs** run'],
    [
      'nine letters',
      'ABCDEFGHI'
        .split('')
        .map((letter) => `- **${letter}.** x`)
        .join('\n'),
    ],
    ['a different language', '- fehlgeschlagen: eins\n- bestanden: zwei'],
    ['a name of an object', '- constructor: one\n- valueOf: two'],
    ['a severity beside a different word', '- High: the water\n- Color: blue'],
    ['a severity beside a result', '- High: the water\n- Passed: the wind'],
  ])('no form for %s', (_, text) => {
    expect(formIn(text)).toBeUndefined();
  });

  test('a severity is only a name if the others are none', () => {
    const text = '- **High:** the water\n- **Color:** blue';
    expect(formIn(text)).toBe('facts');
    expect(html(text)).not.toContain('data-tone');
  });

  test('a name without a place of its own keeps its colon', () => {
    const markup = html('- **Time:** 48 s → 12 s\n\n- **Branch**: main');
    expect(markup).toMatch(/<strong>Time:<\/strong> <del>48 s.*<strong>Branch<\/strong>: main/s);
    expect(markup).not.toContain('nd-markdown-gone');
  });

  test('the words for a state are also the ones of the translation', () => {
    const states: MarkdownWords['states'] = {
      failed: 'Fehlgeschlagen',
      critical: 'kritisch',
      high: 'hoch',
      warning: 'Warnung',
      medium: 'mittel',
      low: 'niedrig',
      skipped: 'nicht ausgeführt',
      passed: 'bestanden',
    };
    const german = (text: string): string =>
      renderToStaticMarkup(
        <MarkdownTranslation words={{ states }}>
          <Markdown text={text} />
        </MarkdownTranslation>,
      );
    const results = german('- fehlgeschlagen: eins\n- **Nicht ausgeführt:** zwei\n- **Bestanden** - drei');
    expect(results).not.toContain('data-nd-form');
    expect(german('- fehlgeschlagen: eins\n- **Nicht ausgeführt:** zwei\n- **Bestanden**: drei')).toMatch(
      /data-tone="danger">fehlgeschlagen<.*data-tone="neutral">Nicht ausgeführt<.*data-tone="success">Bestanden</s,
    );
    // French has a space before the colon. The English words are always there.
    expect(german('- Hoch : eins\n- Low: zwei')).toMatch(/data-tone="danger">Hoch<.*>Low</s);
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
      [letters, 'letters'],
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
    dashes,
    dashPairs,
    files,
    letters,
    pairs,
    pairLines,
    heads,
    points,
    log,
    '**TL;DR:** It works.\n\nMore',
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

describe('files in a list', () => {
  test('have their lines in columns, and the longest change has the longest bar', () => {
    const markup = html(files);
    expect(markup).toContain('data-nd-added="4" data-nd-removed="2"');
    expect(markup.match(/<svg/g)).toHaveLength(2);
    expect(markup).toContain('data-nd-zero="">−0</span>');
    // No path, only a list of files
    expect(html('- `go.mod`\n- `go.sum`')).not.toMatch(/<svg|data-nd-added/);
  });

  test('get their bars at the end of the list', () => {
    expect(html(files, undefined, true)).not.toContain('<path');
    expect(html(files)).toContain('<path');
  });
});

describe('the difference after a change', () => {
  test.each([
    ['14.6 MB → 12.1 MB', '−2.5 MB'],
    ['48 s -> 12 s', '−36 s'],
    ['1,204 → 1,310', '+106'],
    ['40% → 62.5%', '+22.5%'],
    ['−4 → 3', '+7'],
    ['0.1 → 0.3', '+0.2'],
    ['12 s → 12 s', undefined],
    ['1,5 → 2,5', undefined],
    ['1.2.3 → 1.2.4', undefined],
    ['12 s → 4 MB', undefined],
    ['browser → server', undefined],
    ['1 → 2 → 3', undefined],
    ['1 → 2, size 3', undefined],
  ])('%s: %s', (value, wanted) => {
    expect(differenceIn(value)).toBe(wanted);
  });
});

/** The forms of the blocks of a text */
const runsOf = (text: string, growing = false): (string | undefined)[] =>
  cut(text, growing).blocks.map(({ form }) => form);

describe('a form over more than one block', () => {
  test('pairs in paragraphs, and in the lines of one', () => {
    expect(runsOf(`Text\n\n${pairs}\n\nText`)).toEqual([undefined, 'pair', 'pair', 'pair', undefined]);
    expect(html(pairs).match(/data-nd-form="pair"/g)).toHaveLength(3);
    expect(html(pairs)).toContain('data-text="−2"');
    expect(html(pairLines)).toMatch(/<p data-nd-form="pair" data-nd-names="short">.*<br\/>/);
    // A value can start with code.
    expect(html('**Branch:** `feat/cache`\n**State:** `open` since May\n**Owner:** the group')).toContain(
      'data-nd-form="pair"',
    );
    expect(runsOf(dashPairs)).toEqual(['pair', 'pair']);
    expect(html(dashPairs)).toContain(
      '<strong>Cache<span class="nd-markdown-gone nd"> —</span></strong> keeps',
    );
    expect(html(dashPairs.replace('\n\n', '\n')).match(/<br\/>/g)).toHaveLength(1);
    // The two first names decide the room for all.
    expect(
      html('**Next release of it:** a\n\n**B2:** b\n\n**C2:** c').match(/data-nd-names="long"/g),
    ).toHaveLength(3);
  });

  test.each([
    ['one pair alone', '**Note:** a text\n\nMore'],
    ['a pair, a text and a pair', '**Note:** a\n\nText\n\n**Other:** b'],
    ['bold words without a colon', '**Owner** a\n\n**State** b'],
    ['bold words with a hyphen', '**Owner** - a\n\n**State** - b'],
    ['a dash without a value', '**Owner** —\n\n**State** —'],
    ['names without a value', '**Owner:**\n\n**State:**'],
    ['times', '**09:12:** a\n\n**09:20:** b'],
    ['days', '**2026-10-28:** a\n\n**2026-10-29:** b'],
    ['a sentence', `**${'word '.repeat(10)}:** a\n\n**${'word '.repeat(10)}:** b`],
    ['one line of two', '**Owner:** a\nand more'],
  ])('no pair: %s', (_, text) => {
    expect(html(text)).not.toContain('data-nd-form');
  });

  test('titles that say if something is proven', () => {
    expect(html(heads)).toMatch(
      /nd-markdown-head nd" data-tone="success"[^>]*>Verified<.*data-tone="warning"[^>]*>Not tested</s,
    );
    for (const text of [
      '**Verified:**\n\nA text',
      '**Verified:** by hand\n\n- One',
      'Verified:\n\n- One',
      '**Verified by hand:**\n\n- One',
      '**Pros:**\n\n- One',
      '- One\n\n**Verified:**',
    ])
      expect(html(text)).not.toContain('nd-markdown-head');
  });

  test('a summary is only the first paragraph, in one line', () => {
    for (const name of ['TL;DR', 'Summary', 'in short'])
      expect(html(`**${name}:** It works.\n\nMore`)).toContain('<p data-nd-form="summary">');
    for (const text of [
      'Text\n\n**Summary:** It works.',
      '**Summary**\n\nIt works.',
      '**Summary of it:** It works.',
      '**Summary:** It works\nin two lines.',
      '> **Summary:** It works.',
    ])
      expect(html(text)).not.toContain('summary');
  });

  test('numbered points have the blocks below them, also the ones that React draws', () => {
    const markup = html(points);
    expect(markup.match(/data-nd-form="point"/g)).toHaveLength(3);
    expect([...markup.matchAll(/data-nd-below="(\w+)"/g)].map(([, place]) => place)).toEqual([
      'first',
      'below',
      'first',
    ]);
    expect(markup).toMatch(/data-text="01">1\.<\/span> Read it<\/strong><br\/>/);
    expect(markup).toMatch(/<p>The end<\/p><\/div>$/);
    for (const text of [
      '**1. Read it**\n\nMore',
      '**2. Read it**\n\n**3. Write it**',
      '**1. Read it**\n\n**3. Write it**',
      '**1. Read it**\n\n## Title\n\n**2. Write it**',
      '**1. Read it**\n\n---\n\n**2. Write it**',
      '1. Read it\n\nMore',
      '**1.5 times faster**\n\n**2.5 times faster**',
    ])
      expect(html(text)).not.toContain('point');
  });

  test('lines of a log stay lines, and a normal text does not', () => {
    expect(html(log).match(/<br\/>/g)).toHaveLength(2);
    for (const text of [
      '6e04270 fix the cache',
      '6e04270 fix the cache\nand more',
      'defaced walls are bad\neffaced words too',
      '12 `files`\n14 files',
      '1764\n1765',
    ])
      expect(html(text)).not.toContain('<br');
  });
});

describe('a text that grows', () => {
  const all = [
    `**TL;DR:** It works.`,
    'Text',
    pairs,
    'Text',
    heads,
    'Text',
    pairLines,
    '**Alone:** a',
    'Text',
    log,
  ].join('\n\n');

  /** Each new object of a block is one more drawing. */
  test('a block that is not the last one never changes, letter by letter', () => {
    let last: MarkdownCut | undefined;
    for (let end = 1; end <= all.length; end += 1) {
      const next = cut(all.slice(0, end), true, last);
      const old = last?.blocks ?? [];
      // The last one can still change, and all before it stay the same object.
      for (const [at, block] of old.slice(0, -1).entries()) expect(next.blocks[at]).toBe(block);
      // When a block comes, the list draws again. Else only the last block does.
      expect(next.blocks.length).toBeGreaterThanOrEqual(old.length);
      last = next;
    }
    expect(formsOf(cut(all, false, last).blocks)).toEqual(formsOf(cut(all, false).blocks));
  });

  test('a form does not go away or change', () => {
    const seen = new Map<number, string>();
    for (let end = 1; end <= all.length; end += 1)
      for (const { at, form } of cut(all.slice(0, end), true).blocks) {
        if (seen.has(at)) expect(form).toBe(seen.get(at));
        if (form !== undefined) seen.set(at, form);
      }
    // The lines and the pair after them belong together.
    expect([...seen.values()].join(' ')).toBe('summary pair pair pair head head pair pair');
  });

  test('only the start of a next pair and of a list waits', () => {
    expect(countShown('**Owner:** a\n\n**Sta')).toBe(1);
    expect(countShown('**Owner:** a\n\n**State:** b')).toBe(2);
    expect(countShown('**Owner:** a\n\nSta')).toBe(2);
    expect(countShown('**Owner:** a\n\n**A sentence that is much too long for the name')).toBe(2);
    expect(countShown('Text\n\n**Sta')).toBe(2);
    expect(countShown('**Tested:**\n\nT')).toBe(2);
    // At its end, all of a text is there.
    expect(cut('**Owner:** a\n\n**Sta', false).blocks).toHaveLength(2);
  });

  test.each([
    ['pairs', pairLines],
    ['pairs with a dash', dashPairs.replace('\n\n', '\n')],
    ['a log', log],
  ])('a line of %s never stands in the line above it', (_, text) => {
    for (let end = 1; end <= text.length; end += 1) {
      const now = text.slice(0, end);
      const words = wordsOf(html(now, undefined, true)).replaceAll(' ', '');
      // What is not sure yet waits, and all lines above are there.
      expect(withoutSigns(text)).toContain(words);
      const complete = now.slice(0, Math.max(0, now.lastIndexOf('\n')));
      expect(words.startsWith(withoutSigns(complete))).toBe(true);
      const lines = now.split('\n').length;
      expect([lines, lines - 1]).toContain(linesShown(now));
      const last = withoutSigns(now.slice(complete.length));
      if (words === withoutSigns(now) && last !== '') expect(linesShown(now)).toBe(lines);
    }
    expect(html(text, undefined, true)).toContain('<br/>');
  });

  test('a normal next line waits for nothing', () => {
    expect(html('**Owner:** a\nand', undefined, true)).toContain('and');
    expect(html('1764 people came\nto', undefined, true)).toContain('to');
    expect(html('One\n6e0', undefined, true)).toContain('6e0');
    expect(html('One\n**Sta', undefined, true)).toContain('Sta');
    expect(html('- 1764 a\n  6e04270 b', undefined, true)).not.toContain('<br');
  });

  test('numbered points come only with a complete text', () => {
    expect(cut(points, false, cut(points, true)).blocks.some(({ point }) => point)).toBe(false);
    expect(cut(points, false).blocks.some(({ point }) => point)).toBe(true);
  });
});

test('the text of a person has no form and no color of a count', () => {
  const { Block, cut: cutText } = markdownWith({ lineBreaks: true, forms: false });
  const text = [
    steps,
    checks,
    levels,
    facts,
    files,
    letters,
    pairs,
    heads,
    points,
    'It has 214 passed, 2 failed and `a.ts` (+12 −3).',
    '- 1 passed, 2 failed',
  ].join('\n\nText\n\n');
  const markup = cutText(text, false)
    .blocks.map((block) => renderToStaticMarkup(<Block block={block} />))
    .join('');
  expect(markup).toContain('2 failed');
  expect(markup).not.toMatch(/nd-markdown|nd-diff|data-nd-form|data-nd-below|data-tone|<svg|<del>/);
});

test('an application can switch each form off', () => {
  const all: readonly (readonly [keyof Exclude<MarkdownForms, false>, string, RegExp])[] = [
    ['steps', steps, /data-nd-form/],
    ['marks', checks, /data-nd-form|nd-markdown-counts/],
    ['facts', facts, /data-nd-form/],
    ['files', files, /data-nd-form|nd-markdown-lines/],
    ['letters', letters, /data-nd-form|nd-markdown-letter/],
    ['pairs', pairs, /data-nd-form/],
    ['pairs', pairLines, /data-nd-form/],
    ['heads', heads, /nd-markdown-head/],
    ['summary', '**TL;DR:** It works.', /data-nd-form/],
    ['points', points, /data-nd-form|data-nd-below/],
    ['log', log, /<br/],
    ['formulas', 'It is $$x$$', /nd-markdown-math/],
    ['formulas', '```math\nx\n```', /nd-markdown-math/],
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
  expect(html('> [!IMPORTANT]\n> Read this.')).toMatch(/data-tone="info".*Important/s);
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
  ['pairs', '**a b:** c\n\n'.repeat(3000)],
  ['pairs in a paragraph', '**a b:** c\n'.repeat(5000)],
  ['numbered titles', '**1. a**\n\n'.repeat(3000)],
  ['letters of a path', `- \`${'a/'.repeat(50_000)}\`\n- \`a/b.c\``],
  ['points in a name', `- \`${'a.'.repeat(150)}\`\n- \`a.ts\``],
  ['lines of a log', '1 a\n'.repeat(3000)],
  ['digits of a log', `${'1'.repeat(100_000)}\n1 a`],
  ['spaces before a dash', `**a b**${' '.repeat(100_000)}— c\n- **a b**${' '.repeat(100_000)}— c`],
  ['spaces in a line of a log', `1 a\n1${' '.repeat(100_000)}`],
  ['folders in a cell', `| a |\n| --- |\n| ${'a/'.repeat(20_000)} |`],
  ['words in a cell', `| a |\n| --- |\n| ${'aaaaaaaaaaaaaaaaaaaaaaa '.repeat(20_000)}/ |`],
  ['spaces after a name', `**Verified:**${' '.repeat(100_000)}a\n\n- a`],
  ['signs of a line', `**Verified:**\n\n${'- '.repeat(50)}a`],
])('draws the forms of a text with many %s in less than two seconds', (_, text) => {
  const time = timeOf(() => {
    html(text, { lead: true });
    html(text, { lead: true }, true);
  });
  expect(time).toBeLessThan(2000);
});

describe('formulas', () => {
  const none = { forms: { formulas: false } };

  test('a block of code with the language `math` is one, also in a list and while it grows', () => {
    for (const text of ['```math\nx^2\n```', '~~~ math\nx^2\n~~~', '- a\n\n  ```math\n  x^2\n  ```']) {
      expect(html(text)).toMatch(
        /<div class="nd-markdown-math nd"><code class="nd-code nd">x\^2<\/code><\/div>/,
      );
      expect(html(text)).not.toContain('nd-code-block');
    }
    expect(html('```math\nx^2', undefined, true)).toContain('nd-markdown-math');
    for (const text of ['```maths\nx\n```', '```tex\nx\n```', '```\nmath\n```'])
      expect(html(text)).not.toContain('nd-markdown-math');
  });

  test('a component of the application for `math` stays the one that draws it', () => {
    const own = renderToStaticMarkup(
      <Markdown
        text={'```math\nx\n```'}
        rules={{ blocks: { math: ({ text }) => <pre>{`own ${text}`}</pre> } }}
      />,
    );
    expect(own).toContain('<pre>own x</pre>');
  });

  test('without them, the text of a person stays as it is, with its bold words', () => {
    const { Block, cut: cutText, words } = markdownWith({ lineBreaks: true, forms: false });
    const draw = (text: string): string =>
      cutText(text, false)
        .blocks.map((block) => renderToStaticMarkup(<Block block={block} />))
        .join('');
    expect(draw('It costs $$ **now** and $$ later')).toBe(
      '<p>It costs $$ <strong>now</strong> and $$ later</p>',
    );
    expect(draw('$$\nx\n\n- **y**\n$$')).toContain('<li><strong>y</strong>');
    expect(draw('```math\nx\n```')).toContain('nd-code-block');
    for (const text of [
      'It costs $$ **now** and $$ later',
      '$$\nx\n$$',
      '```math\nx\n```',
      'a[^1]\n\n[^1]: $$x$$',
    ])
      expect(
        withoutSpaces(
          cutText(text, false)
            .blocks.map((block) => words(block))
            .join(''),
        ),
      ).toBe(withoutSpaces(wordsOf(draw(text)).replaceAll(/[↩¹]/g, '')).replace(/^a1/, 'a'));
  });

  test('a long text is searched for one in a short time', () => {
    const start = performance.now();
    for (const sign of ['``` ', '~', '\\ ', '$ ', `~~~${' '.repeat(100)}`]) {
      const [block] = cut(`a ${sign.repeat(50_000)}`, false).blocks;
      if (block) expect(withoutFormulas(block)).toBe(block);
    }
    expect(performance.now() - start).toBeLessThan(2000);
  });

  test('a provider can switch them off too', () => {
    expect(
      renderToStaticMarkup(<Markdown text={'A $$x$$ b\n\n[^1]\n\n[^1]: $$y$$'} rules={none} />),
    ).not.toContain('nd-markdown-math');
  });
});

test('a long path in a cell has a place for a new line after each folder, and its words stay', () => {
  const path = 'src/components/things/the-name.test.tsx';
  const cells = (cell: string): string => html(`| File | More |\n| --- | --- |\n| ${cell} | b |`);
  for (const text of [`See ${path} now`, `\`${path}\``, `[${path}](/a)`]) {
    const markup = cells(text);
    expect(markup.match(/<span class="nd-break nd"><\/span>/g)).toHaveLength(3);
    expect(markup.replaceAll('<span class="nd-break nd"></span>', '')).toContain(path);
  }
  for (const text of ['src/a.ts', 'and/or, now/then and here/there', 'averylongwordwithoutanyfolderinit'])
    expect(cells(text)).not.toContain('nd-break');
  // Out of a table, a word breaks at each place.
  expect(html(`See ${path}`)).not.toContain('nd-break');
});
