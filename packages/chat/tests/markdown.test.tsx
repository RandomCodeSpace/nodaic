import type { ReactElement } from 'react';
import type { Nodes } from 'mdast';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { describe, expect, test } from 'vitest';
import { colorsOf } from '../src/components/markdown-colors.ts';
import { cut, type MarkdownBlock, type MarkdownCut } from '../src/components/markdown-cut.ts';
import {
  Markdown,
  markdown,
  MarkdownProvider,
  markdownWith,
  type MarkdownCodeBlockProps,
  type MarkdownRules,
} from '../src/markdown.ts';
import { definitionsIn, treeOf } from '../src/components/markdown-tree.ts';
import { htmlText, texts, withoutTags } from './markdown-texts.ts';
import { timeOf } from '../../ui/tests/time.ts';

const html = (text: string, growing = false, rules?: MarkdownRules): string =>
  renderToStaticMarkup(<Markdown text={text} growing={growing} {...(rules && { rules })} />);

/** The blocks that the text has now, as plain text. It is what a person sees at the end of a text that grows. */
const seen = (text: string): string => withoutTags(html(text, true)).trim();

/** A copy has "[x]" before a task, and nobody sees it. */
const withoutCopied = (markup: string): string =>
  markup.replaceAll(/<span [^>]* data-nd-copied="">[^<]*<\/span>/g, '');

/** Only the tags of the text itself, and its words. The parts of Nodaic around a table and around code are not in it. */
function plain(markup: string): string {
  return (
    withoutCopied(markup)
      .replaceAll(/<link [^>]*>/g, '')
      .replaceAll(/<h2 class="sr-only"[^>]*>.*?<\/h2>/g, '')
      // The mark of a task is no control here.
      .replaceAll(/<span role="img"[^>]* data-state="(done|open)"[^>]*><\/span>/g, (_, state: string) =>
        state === 'done' ? '<input type="checkbox" checked=""/>' : '<input type="checkbox"/>',
      )
      // The line with the name of the language and the button for the copy
      .replaceAll(/<figcaption.*?<\/figcaption>|<div class="nd-code-corner.*?<\/button><\/div>/gs, '')
      .replaceAll(/<\/?(?:figure|div|span)\b[^>]*>/g, '')
      .replaceAll(/<(\w+)([^>]*?)\/?>/g, (_, tag: string, attributes: string) => {
        const kept = [...attributes.matchAll(/ (href|src|alt|start|type|checked)="([^"]*)"/g)]
          .filter(([, name, value = '']) => name !== 'href' || !value.startsWith('#'))
          .map(([, name, value]) => ` ${name ?? ''}="${(value ?? '').replaceAll('%20', ' ')}"`);
        return `<${tag}${kept.toSorted().join('')}>`;
      })
      .replaceAll(/\s+/g, ' ')
      .replaceAll(/ ?(<[^>]+>) ?/g, '$1')
      .replaceAll('<p></p>', '')
      .trim()
  );
}

const safe: MarkdownRules = { image: (address) => address };
const theirs = (text: string): string =>
  plain(renderToStaticMarkup(<ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>));
/** A picture is also a button here. */
const ours = (text: string): string => plain(html(text, false, safe)).replaceAll(/<\/?button[^>]*>/g, '');

describe('the text and the tags are the ones of react-markdown', () => {
  test.each(Object.entries(texts))('%s', (_, text) => {
    expect(ours(text)).toBe(theirs(text));
  });

  test('all texts in one', () => {
    const all = Object.values(texts).join('\n\n');
    const blocks = markdown.cut(all, false).blocks;
    const markup = renderToStaticMarkup(
      <MarkdownProvider rules={safe}>
        {blocks.map((block) => (
          <markdown.Block key={block.text} block={block} />
        ))}
      </MarkdownProvider>,
    );
    expect(plain(markup).replaceAll(/<\/?button[^>]*>/g, '')).toBe(theirs(all));
  });
});

/** The same numbers in each run */
function randomFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const pieces = [
  '- a',
  '* b',
  '1. c',
  '2. d',
  '> ',
  '    ',
  '  ',
  '   ',
  '\t',
  '# ',
  '```',
  '```js',
  '~~~',
  '$$',
  '\\[',
  '\\]',
  '---',
  '===',
  '|a|b|',
  '|-|-|',
  '| c',
  '<div>',
  '<!--',
  '-->',
  '<pre>',
  '</pre>',
  '[a]: b',
  '[^a]: b',
  '[a]',
  '[^a]',
  '[x][a]',
  '**',
  '*',
  '`',
  '_',
  '~~',
  '\\(',
  '\\)',
  '[x](y)',
  '[x](',
  'text',
  'a b',
  ' ',
  '\n',
  '\n',
  '\n',
  '\n',
  '\n\n',
  '\n\n',
  '\n\n',
];

function* randomTexts(seed: number, count: number): Generator<string> {
  const random = randomFrom(seed);
  for (let at = 0; at < count; at += 1)
    yield Array.from(
      { length: 3 + Math.floor(random() * 12) },
      () => pieces[Math.floor(random() * pieces.length)] ?? '',
    ).join('');
}

const isShown = ({ type }: Nodes): boolean => !/efinition/.test(type);

/** What a block draws, without its place in the text and without spaces at its end */
const treesOf = (blocks: readonly MarkdownBlock[]): unknown => {
  const nodes = blocks.flatMap((block) => treeOf(block).root.children).filter(isShown);
  return JSON.parse(
    JSON.stringify(nodes, (key, value: unknown) => {
      if (key === 'position') return undefined;
      return typeof value === 'string' ? value.trimEnd() || undefined : value;
    }),
  );
};

const facts = ({ blocks }: MarkdownCut): unknown =>
  blocks.map(({ notes, links, marks, ...block }) => [
    block,
    [...(links ?? [])],
    [...(marks ?? [])],
    notes?.map(({ id, number, marks: count }) => [id, number, count]),
  ]);

/** The computers of CI are slow. */
const slower = process.env['CI'] ? 4 : 1;
/** Many texts. A server with other work needs more than the five seconds of a normal test. */
const slow = 20_000;

describe('the cut', () => {
  test(
    'a block draws the same alone as in the text',
    () => {
      for (const text of randomTexts(1, 1500)) {
        const own = cut(text, false).blocks.filter(({ kind }) => kind !== 'notes');
        // The complete text as one block
        const [first] = own;
        const all = first ? [{ ...first, kind: 'list', source: text } as const] : [];
        expect(treesOf(own), JSON.stringify(text)).toEqual(treesOf(all));
      }
    },
    slow,
  );

  test(
    'letter by letter, it is the same as in one piece',
    () => {
      for (const text of [...Object.values(texts), ...randomTexts(2, 150)]) {
        let last: MarkdownCut | undefined;
        for (let end = 1; end <= text.length; end += 1) {
          last = cut(text.slice(0, end), true, last);
          if (end % 7 === 0) expect(facts(last)).toEqual(facts(cut(text.slice(0, end), true)));
        }
        expect(facts(cut(text, false, last))).toEqual(facts(cut(text, false)));
      }
    },
    slow,
  );

  test('a complete block stays the same object while the text grows', () => {
    const text = 'One\n\n- a\n- b\n\n```js\n1\n\n2\n```\n\nThe last';
    const before = cut(text, true);
    const after = cut(`${text} words\n\nand more`, true, before);
    expect(before.blocks).toHaveLength(4);
    expect(after.blocks.slice(0, 3).every((block, at) => block === before.blocks[at])).toBe(true);
    expect(after.blocks[3]).not.toBe(before.blocks[3]);
    expect(cut(`${text} words\n\nand more`, true, after)).toBe(after);
  });

  test('a different text keeps what is equal', () => {
    const before = cut('One\n\nTwo\n\nThree', false);
    const after = cut('One\n\nTWO\n\nThree', false, before);
    expect(after.blocks.map((block, at) => block === before.blocks[at])).toEqual([true, false, true]);
  });

  test('an address that comes later changes only the blocks that name it', () => {
    const text = 'See [a].\n\nNothing here.\n\nSee [b].\n\n';
    const before = cut(text, true);
    const after = cut(`${text}[a]: https://example.com\n\nend`, true, before);
    expect(after.blocks.slice(0, 3).map((block, at) => block === before.blocks[at])).toEqual([
      false,
      true,
      true,
    ]);
    const later = cut(`${text}[a]: https://example.com\n\nend\n\n[b]: /b\n\nend`, true, after);
    expect(later.blocks.slice(0, 3).map((block, at) => block === after.blocks[at])).toEqual([
      true,
      true,
      false,
    ]);
  });

  test('the first address with a label counts, also in a list', () => {
    expect(html('[A]\n\n- [a]: /one\n\n[a]: /two')).toContain('href="/one"');
    expect([...definitionsIn('[a]: /1 "T"\n[b]: <x y>').links]).toEqual([
      ['a', { url: '/1', title: 'T' }],
      ['b', { url: 'x y', title: undefined }],
    ]);
  });

  test('footnotes have the order of their marks, and different texts have different ids', () => {
    const text = 'B[^b] and A[^a].\n\n[^a]: First, see [^c]\n[^b]: Second\n\n[^c]: Third';
    const markup = html(text);
    expect(plain(markup)).toBe(
      '<p>B<sup><a>1</a></sup>and A<sup><a>2</a></sup>.</p>' +
        '<section><ol><li><p>Second<a>↩</a></p></li><li><p>First, see<sup><a>3</a></sup><a>↩</a></p></li>' +
        '<li><p>Third<a>↩</a></p></li></ol></section>',
    );
    const ids = [...`${markup}${html(`${text}\n\nmore`)}`.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id);
    const names = [...markup.matchAll(/ href="#([^"]+)"/g)].map(([, id]) => id);
    expect(ids.length).toBe(12);
    expect(names.every((name) => ids.includes(name))).toBe(true);
    expect(html(`Other ${text}`)).not.toContain(` id="${ids[0] ?? ''}"`);
  });
});

const countOf = (text: string): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const [word] of text.matchAll(/[\p{L}\d]+/gu)) counts.set(word, (counts.get(word) ?? 0) + 1);
  return new Map([...counts].toSorted(([a], [b]) => (a < b ? -1 : 1)));
};

const seenIn = (text: string): string | undefined => {
  const [block] = cut(text, false).blocks;
  return block && markdown.words?.(block);
};

test('the words for "Find" are the ones that a person sees', () => {
  for (const [name, text] of Object.entries({ ...texts, htmlText })) {
    if (name === 'footnotes') continue;
    for (const block of cut(text, false).blocks) {
      const markup = renderToStaticMarkup(<markdown.Block block={block} />);
      const shown = withoutTags(
        withoutCopied(markup).replaceAll(/<\/?(?:a|code|del|em|span|strong)\b[^>]*>/g, ''),
        ' ',
      ).replaceAll(/&#?\w+;/g, ' ');
      const words = (markdown.words?.(block) ?? '').replaceAll(/[&<>"'\u00A0]/g, ' ');
      expect(countOf(words), `${name}: ${block.source}`).toEqual(countOf(shown));
    }
  }
  expect(seenIn('A **bold** and `co_de` [link](https://a.b/c "T") of 2 * 3 in snake_case_x.')).toBe(
    'A bold and co_de link of 2 * 3 in snake_case_x.',
  );
});

describe('the end of a text that grows', () => {
  test.each([
    ['a **bol', 'a bol', 'strong'],
    ['a **bold*', 'a bold', 'strong'],
    ['a **bold **', 'a bold', ''],
    ['a **', 'a', ''],
    ['a *it', 'a it', 'em'],
    ['a ***bo', 'a bo', 'strong'],
    ['a **b *c', 'a b c', 'em'],
    ['a ~~ol', 'a ol', 'del'],
    ['a `co', 'a co', 'code'],
    ['a `co de``', 'a co de', 'code'],
    ['a `', 'a', ''],
    ['a [link](htt', 'a link', ''],
    ['a [link](https://example.com "T', 'a link', ''],
    ['a [**link', 'a link', 'strong'],
    ['a [link]', 'a link', ''],
    ['see [the', 'see the', ''],
    ['list[0', 'list[0', ''],
    ['a ![pic](htt', 'a', ''],
    ['a ![pic', 'a', ''],
    ['a $$x^', 'a', ''],
    ['a \\(x', 'a', ''],
    ['a <!-- com', 'a', ''],
    ['a <https://exa', 'a', ''],
    ['2 * 3', '2 * 3', ''],
    ['5*3', '5*3', ''],
    ['snake_ca', 'snake_ca', ''],
    ['costs ~100', 'costs ~100', ''],
    ['text\n-', 'text', ''],
    ['text\n---', 'text', ''],
    ['text\n\n1', 'text', ''],
    ['text\n\n- [', 'text', ''],
    ['- a\n- [x]', 'a', ''],
    ['- a\n- **b', 'ab', 'strong'],
    ['# Ti **t', 'Ti t', 'strong'],
    ['#', '', ''],
    ['| a | b |', '', ''],
    ['| a | b |\n| --', '', ''],
    ['| a |\n| - |\n| x |\n| y', 'ax', 'table'],
    ['```ts', '', ''],
    ['```ts\nconst a = `x`;\n``', 'tsconst a = `x`;', 'pre'],
    ['- a\n\n  ```', 'a', ''],
    ['[a]: https://exa', '', ''],
    ['> [!NO', '', ''],
  ])('%j shows %j', (text, words, tag) => {
    const markup = html(text, true);
    expect(seen(text).replaceAll('\n', '')).toBe(words);
    if (tag) expect(markup).toMatch(new RegExp(`<${tag}[ >]`));
  });

  test('no letter of an answer brings a sign that goes away again', () => {
    const text =
      'The **build** of `app.ts` is [here](https://example.com/a), and ~~not~~ *there*.\n\n- **One:** a\n- two';
    for (let end = 1; end < text.length; end += 1) expect(seen(text.slice(0, end))).not.toMatch(/[*`~[\]()]/);
  });

  test('at the end, all signs are as in the text', () => {
    expect(html('a **bol')).toBe(html('a **bol', false));
    expect(html('a **bol')).toContain('a **bol');
    expect(html('| a | b |')).toContain('| a | b |');
  });
});

const secret = 'alert(1)';

describe('a text that nobody trusts', () => {
  test.each([
    `javascript:${secret}`,
    `JavaScript:${secret}`,
    `java&Tab;script:${secret}`,
    `java&#10;script:${secret}`,
    `vbscript:${secret}`,
    `data:text/html,${secret}`,
    'file:///etc/hosts',
    'blob:https://example.com/1',
  ])('no address: %s', (address) => {
    const markup = html(
      `[a](${address}) [b](<${address}>) [c] ![d](${address}) <${address}>\n\n[c]: ${address}`,
      false,
      safe,
    );
    expect(markup).not.toMatch(/href="(?!http)/i);
    expect(html(`![d](${address})`)).not.toContain('<img');
  });

  test('HTML is a text in each place', () => {
    const attack = '<img src=x onerror=alert(1)><script>alert(1)</script>';
    const all = [
      attack,
      `a ${attack}`,
      `# ${attack}`,
      `- ${attack}`,
      `> ${attack}`,
      `| ${attack} |\n| - |\n| ${attack} |`,
      `\`${attack}\``,
      `\`\`\`html ${attack}\n${attack}\n\`\`\``,
      `[${attack}](https://example.com "${attack}")`,
      `a[^1]\n\n[^1]: ${attack}`,
      `$$${attack}$$`,
      `> [!NOTE]\n> ${attack}`,
    ].join('\n\n');
    for (const growing of [false, true]) expect(html(all, growing)).not.toMatch(/<(?:img|script)|\son\w+="/);
    expect(
      plain(html(htmlText))
        .replaceAll(/<\/?(?:p|strong)>/g, ' ')
        .replaceAll(/\s+/g, ' ')
        .trim(),
    ).toBe(
      'A &lt;b&gt;word&lt;/b&gt; and &lt;br&gt; a line. &lt;details&gt; &lt;summary&gt;More&lt;/summary&gt; Hidden text ' +
        '&lt;/details&gt; &lt;div class=&quot;a&quot;&gt;text&lt;/div&gt; &lt;script&gt; alert(1) &lt;/script&gt; end of it',
    );
  });

  test('no picture loads without a rule', () => {
    expect(html('![A chart](https://example.com/a.png)')).toBe(
      '<div class="nd-prose nd-flow nd" data-compact=""><p><a href="https://example.com/a.png" target="_blank" ' +
        'rel="noopener noreferrer">A chart</a></p></div>',
    );
  });

  test.each([
    ['tabs in a line of signs', `-|${'\t|'.repeat(50_000)}x`],
    ['cells with a tab', `-|${'\t'.repeat(100_000)}x`],
    ['spaces after a line of a table', `a\n-${' '.repeat(100_000)}x`],
    ['starts of a link', `a${']('.repeat(50_000)}`],
    ['stars in code', `\`${'*'.repeat(100_000)}`],
    ['a row of signs of code', `\`a${'`'.repeat(100_000)}b`],
    ['tabs after a fence', `\`\`\`${'\t'.repeat(100_000)}\``],
    ['tabs after a formula', `\\[${'\t'.repeat(100_000)}x`],
    ['titles', '# a\n'.repeat(30_000)],
    ['steps', '1. **a** b\n'.repeat(30_000)],
    ['spaces before a sign', `-${' '.repeat(100_000)}✅`],
    ['numbers in a report', `${'1,'.repeat(50_000)} failed 1 passed`],
  ])('finds the words and the end of a text with many %s at once', (_, text) => {
    const time = timeOf(() => {
      for (const growing of [true, false])
        for (const block of markdown.cut(text, growing).blocks) {
          markdown.words?.(block);
          markdown.guess(block, 700);
        }
    });
    // It is much less on a computer with nothing else to do.
    expect(time).toBeLessThan(2000 * slower);
  });

  test('a long list is drawn at once', () => {
    expect(timeOf(() => void html('- a\n  '.repeat(4000)))).toBeLessThan(1000 * slower);
  });

  test.each(['[', '*', '|'])('100,000 times %j is drawn at once', (sign) => {
    expect(timeOf(() => void html(sign.repeat(100_000)))).toBeLessThan(2000 * slower);
    expect(timeOf(() => void html(sign.repeat(100_000), true))).toBeLessThan(2000 * slower);
  });

  // With a time that grows with the square of the length, each of them would need some seconds.
  test.each([
    '`',
    '>',
    '<',
    ']',
    '~',
    '_',
    '$',
    '\\(',
    '![',
    '*a',
    '~a',
    '`a',
    '- ',
    '<a ',
    '**a ',
    '[a](',
    '[^a]',
    '[a][b]',
    'a@',
    'www.a.b ',
    '&amp;',
    '$$ ',
    '*a\n2. *b\n',
    '[a]: b\n',
    '|a|\n',
    '\\',
  ])('many times %j is drawn at once', (sign) => {
    const text = `[b]: c\n\n${sign.repeat(Math.ceil(25_000 / sign.length))}`;
    expect(timeOf(() => void html(text))).toBeLessThan(1000 * slower);
    expect(timeOf(() => cut(text, true).blocks.forEach(treeOf))).toBeLessThan(1000 * slower);
  });

  test('very deep lists, quotes and marks draw', () => {
    const list = Array.from({ length: 400 }, (_, at) => `${' '.repeat(at * 2)}- a`).join('\n');
    expect(html(list)).toContain('- a');
    expect(html(`${'> '.repeat(5000)}a`)).toContain('a');
    expect(html(`${'*a **b '.repeat(300)}${'** *'.repeat(300)}`)).toContain('a');
  });
});

const watch = (): (() => void) => () => undefined;

const Own = ({ text, language, growing }: MarkdownCodeBlockProps): ReactElement => (
  <div title={language}>{`${text} ${String(growing)}`}</div>
);

describe('the rules of an application', () => {
  test('a link, a path and a word', () => {
    const rules: MarkdownRules = {
      link: (address, words) =>
        address.startsWith('/files/')
          ? { kind: 'file', href: address, label: words, detail: 'temporary' }
          : undefined,
      code: (words) => (words.includes('/') ? { kind: 'file', href: `/open/${words}` } : undefined),
      words: [
        {
          find: /!(\d+)/,
          link: ([, number]) => ({ kind: 'link', href: `/mr/${number ?? ''}`, icon: <svg /> }),
        },
        { find: /nothing/, link: () => undefined },
      ],
    };
    const markup = html(
      'See [the report](/files/a.md), `src/app.ts:25`, `code`, !72 and !73, nothing, [!74](https://example.com).',
      false,
      rules,
    );
    expect([...markup.matchAll(/href="([^"]+)"/g)].map(([, address]) => address)).toEqual([
      '/files/a.md',
      '/open/src/app.ts:25',
      '/mr/72',
      '/mr/73',
      'https://example.com',
    ]);
    expect(markup).toContain('temporary');
    expect(markup).toContain('<code>code</code>');
    expect(withoutTags(markup)).toBe(
      'See the report temporary, src/app.ts:25, code, !72 and !73, nothing, !74.',
    );
  });

  test('an unsafe address of a rule is no link, and a rule without one is no control', () => {
    const rules: MarkdownRules = {
      link: () => ({ kind: 'link', href: `javascript:${secret}` }),
      code: () => ({ kind: 'file' }),
    };
    expect(html('[a](/b) `a/b.ts`', false, rules)).not.toMatch(/<a |<button/);
  });

  test('the server knows no late answer, and a file has its box already', () => {
    const known = { read: () => ({ kind: 'link', href: '/a' }) as const, watch };
    const markup = html('`a` `b` `c`', false, {
      code: (words) => (words === 'a' ? known : words === 'b' ? { ...known, kind: 'file' } : undefined),
    });
    expect(markup).not.toContain('<a ');
    expect(markup).toContain('<p><code>a</code> <span class="nd-file-link nd" data-waiting="button">');
  });

  test('at the end of a text that grows, a name waits until it is complete', () => {
    const asked: string[] = [];
    const rules: MarkdownRules = {
      code: (words) => void asked.push(words),
      link: (address) => void asked.push(address),
      words: [{ find: /!\d+/, link: ([words]) => void asked.push(words) }],
    };
    html('`a/b.ts` and `src/ap', true, rules);
    html('see !7', true, rules);
    html('see https://example.com/a', true, rules);
    expect(asked).toEqual(['a/b.ts']);
    html('see !7 ', true, rules);
    html('see !72.', true, rules);
    expect(asked).toEqual(['a/b.ts', '!7', '!72']);
  });

  test('a component for the code of a language', () => {
    const rules = { blocks: { csv: Own } };
    expect(html('```csv\na,b\n```', false, rules)).toContain('<div title="csv">a,b false</div>');
    expect(html('```csv\na,b', true, rules)).toContain('<div title="csv">a,b true</div>');
    expect(html('```csv\na,b\n```', true, rules)).toContain('<div title="csv">a,b false</div>');
    expect(html('```constructor\na\n```', false, rules)).toContain('nd-code-block');
  });

  test('the name of a language has large or small letters, and can have more after a colon', () => {
    const rules = { blocks: { csv: Own, suggestion: Own, 'a:b': Own } };
    expect(html('```CSV\na,b\n```', false, rules)).toContain('<div title="csv">a,b false</div>');
    expect(html('```suggestion:-0+1\na\n```', false, rules)).toContain(
      '<div title="suggestion">a false</div>',
    );
    expect(html('```a:b\na\n```', false, rules)).toContain('<div title="a:b">a false</div>');
    // Without a component, the name stays as it is in the text.
    expect(html('```JSON:data\n{}\n```', false, rules)).toContain('JSON:data');
    expect(html('```MATH\nx\n```')).toContain('nd-markdown-math');
    const [block] = markdown.cut('```Math\nx\n```', false).blocks;
    expect(block && markdown.words(block).trim()).toBe('x');
  });

  test('a file for a container has colors', () => {
    const [line = []] = colorsOf('FROM node:24 AS build', 'dockerfile') ?? [];
    expect(line.filter(({ kind }) => kind === 'keyword').map(({ text }) => text)).toEqual(['FROM']);
  });

  test('line breaks of a person', () => {
    expect(plain(html('one\ntwo\n\nthree', false, { lineBreaks: true }))).toBe(
      '<p>one<br>two</p><p>three</p>',
    );
  });

  test('the own rules stand in front of the ones of the page', () => {
    const { Block } = markdownWith({ code: () => ({ kind: 'link', href: '/own' }) });
    const [block] = markdown.cut('`a` !1', false).blocks;
    if (!block) throw new Error('No block');
    const page: MarkdownRules = {
      code: () => ({ kind: 'link', href: '/page' }),
      words: [{ find: /!1/, link: () => ({ kind: 'link', href: '/word' }) }],
    };
    const markup = renderToStaticMarkup(
      <MarkdownProvider rules={page}>
        <Block block={block} />
      </MarkdownProvider>,
    );
    expect(markup).toContain('href="/own"');
    expect(markup).toContain('href="/word"');
  });
});

describe('formulas and notes', () => {
  test('two dollars and the brackets of TeX are a formula, and one dollar is money', () => {
    const formulas = (text: string): string[] =>
      [...html(text).matchAll(/<(div|span) class="nd-markdown-math nd"><code[^>]*>([^<]*)/g)].map(
        ([, tag, formula]) => `${tag ?? ''} ${formula ?? ''}`,
      );
    expect(formulas('It costs $5 and $10.')).toEqual([]);
    expect(formulas('a $$x$$ b \\(y\\) c \\[z\\] d')).toEqual(['span x', 'span y', 'span z']);
    expect(formulas('$$x$$')).toEqual(['div x']);
    expect(formulas('\\[ x \\]')).toEqual(['div x']);
    expect(formulas('$$x$$  \n')).toEqual(['div x']);
    for (const formula of ['\\(x\\)', '$$x$$', '\\[x\\]'])
      expect(html(`before ${formula} after`)).toMatch(/before <span.*<\/span> after/);
    expect(formulas('text\n$$\nx\n\n- y\n$$\ntext')).toEqual(['div x\n\n- y']);
    expect(formulas('\\[\nx \\\\\n= y\n\\]')).toEqual(['div x \\\\\n= y']);
    expect(formulas('- a\n\n  $$\n  x\n  y\n  $$')).toEqual(['div x\ny']);
    expect(formulas('`$$x$$` \\\\(y\\\\) $$ open')).toEqual([]);
    expect(html('It costs $5 and $10.')).toContain('It costs $5 and $10.');
  });

  test('the notes of GitHub', () => {
    const markup = html(
      '> [!WARNING]\n> Be **careful**.\n>\n> Now\n\n> [!OTHER]\n> a\n\n> [!tip]\n>\n> - a',
    ).replaceAll(/<span class="nd-icon nd"[^>]*><\/span>/g, '[icon]');
    expect(markup).toContain(
      '<blockquote data-nd-alert="" data-tone="warning"><p>[icon]<strong>Warning</strong> Be <strong>careful</strong>.</p><p>Now</p>',
    );
    expect(markup).toContain('[!OTHER]');
    expect(markup).toContain('<strong>Tip</strong></p><ul>');
  });
});

test('the server HTML has no styles and no scripts', () => {
  const markup = renderToString(<Markdown text={Object.values(texts).join('\n\n')} />);
  expect(markup).not.toMatch(/\sstyle=|<(?:style|script)|\son\w+="/);
});

/** 500 KB with all usual forms */
const long = Array.from(
  { length: 1700 },
  (_, at) =>
    `## Part ${String(at)}\n\nThe build of \`src/app.ts\` takes **${String(at)} seconds** and [the log](https://example.com/${String(at)}) ` +
    'says why. It is a normal sentence with some words, and then one more.\n\n- one\n- two with `code`\n  - three\n\n' +
    `\`\`\`ts\nconst a = ${String(at)};\n\nexport default a;\n\`\`\`\n\n| File | Lines |\n| --- | ---: |\n| a.ts | ${String(at)} |\n\n`,
).join('');

/** The fastest one of some runs, because the first ones can be slow. */
const fastest = (run: () => void, count: number): number =>
  Math.min(...Array.from({ length: count }, () => timeOf(run)));

test('500 KB: a cut and one more piece are fast', () => {
  expect(long.length).toBeGreaterThan(500_000);
  expect(fastest(() => void cut(long, false), 15)).toBeLessThan(15 * slower);
  let text = long;
  let last = cut(text, true);
  const more = (): void => {
    text += 'word ';
    last = cut(text, true, last);
  };
  expect(fastest(more, 41)).toBeLessThan(slower);
});

test('500 KB: only the first blocks are on the page', () => {
  expect(html(long).match(/<h2>/g)?.length).toBeLessThan(12);
});
