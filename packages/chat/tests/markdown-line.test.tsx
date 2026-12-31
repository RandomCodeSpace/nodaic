import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { markdown, MarkdownProvider, markdownWith, type MarkdownRules } from '../src/markdown.ts';

const html = (node: ReactNode): string => renderToStaticMarkup(<>{node}</>);

describe('one line', () => {
  test.each([
    ['Only words', 'Only words'],
    ['Denied `rm -rf a`', 'Denied <code class="nd-code nd">rm -rf a</code>'],
    ['A **bold** word', 'A <strong class="nd-markdown-strong nd">bold</strong> word'],
    ['Two\nlines  \n here', 'Two lines here'],
    ['', ''],
  ])('%j', (text, result) => {
    expect(html(markdown.line(text))).toBe(result);
  });

  test('a link is one element, and an unsafe one is a text', () => {
    const link = html(markdown.line('From [the docs](https://example.com/a)'));
    expect(link).toMatch(/^From <a [^>]*href="https:\/\/example\.com\/a"[^>]*>the docs<\/a>$/);
    expect(link).toContain('rel="noopener noreferrer"');
    expect(html(markdown.line('[a](javascript:alert(1))'))).toBe('a');
  });

  test.each([
    '# No title',
    '1. No list',
    '- No list',
    '> No quote',
    '| a | b |',
    '***',
    '```js',
    '[a]: b',
    '    four spaces',
    'costs $$5 and $$6',
    '<b>no element</b>',
    '<!-- no comment -->',
  ])('has no block: %j', (text) => {
    const shown = html(markdown.line(text)).replaceAll('&lt;', '<').replaceAll('&gt;', '>');
    expect(shown).toBe(text.trim());
    expect(markdown.lineWords(text)).toBe(text.trim());
  });

  test('a picture is a link, also with a rule for pictures', () => {
    const { line } = markdownWith({ image: (address) => address });
    expect(html(line('![A chart](https://example.com/a.png)'))).toMatch(/^<a [^>]*>A chart<\/a>$/);
  });

  test('has the rules of the page and its own ones, and they know the entry', () => {
    const page: MarkdownRules = {
      words: [
        { find: /!\d+/, link: ([words], { entry }) => ({ kind: 'link', href: `#${String(entry)}${words}` }) },
      ],
    };
    const { line } = markdownWith({ code: (words) => ({ kind: 'link', href: `#${words}` }) });
    const shown = html(<MarkdownProvider rules={page}>{line('See !7 and `a`', 'e1')}</MarkdownProvider>);
    expect(shown).toContain('href="#e1!7"');
    expect(shown).toContain('href="#a"');
  });

  test('has no forms', () => {
    expect(html(markdown.line('2 passed, 1 failed (+1 −2)'))).toBe('2 passed, 1 failed (+1 −2)');
  });

  test('its words are the ones that a person sees', () => {
    for (const text of ['Denied `rm`, **not** [this](#a) &amp; *that* ~~one~~', 'a\nb', '![x](y)', 'a \\* b'])
      expect(markdown.lineWords(text)).toBe(
        html(markdown.line(text))
          .replaceAll(/<[^>]*>/g, '')
          .replaceAll('&amp;', '&'),
      );
  });

  test.each(['[', '*', '`', '`a', '![', '**a ', '[a](', '\n ', '<a ', '~a', '&amp;', '\\'])(
    'many %j at once need less than two seconds',
    (sign) => {
      // The first is as long as a line can be, and the second is drawn as it is.
      for (const length of [20_000, 200_000]) {
        const text = sign.repeat(Math.floor(length / sign.length));
        const start = performance.now();
        html(markdown.line(text));
        expect(performance.now() - start).toBeLessThan(1500);
      }
    },
  );
});
