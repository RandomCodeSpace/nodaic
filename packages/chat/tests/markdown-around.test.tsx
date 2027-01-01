import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { Markdown, markdownWith, type LinkSource, type MarkdownRules } from '../src/markdown.ts';
import { timeOf } from '../../ui/tests/time.ts';

const html = (text: string, rules: MarkdownRules, growing = false): string =>
  renderToStaticMarkup(<Markdown text={text} rules={rules} growing={growing} />);

/** What each rule knows about the words around `42`, a link, code, bold words or a picture */
function around(text: string, growing = false): string[] {
  const seen: string[] = [];
  const add = (words: string, { before, after }: { before: string; after: string }): undefined =>
    void seen.push(`${before}[${words}]${after}`);
  html(
    text,
    {
      words: [{ find: /\b42\b/, link: ([words], place) => add(words, place) }],
      link: (_, words, place) => add(words, place),
      code: add,
      bold: (words, place) => (words.includes('bold') ? add(words, place) : undefined),
      image: (_, alt, place) => add(alt, place),
    },
    growing,
  );
  return seen;
}

describe('what stands around the words of a rule', () => {
  test.each([
    ['in one text', 'See the job 42 and 42.', ['See the job [42] and 42.', 'See the job 42 and [42].']],
    ['over other parts', 'The **job** `a` 42, *done*', ['The job [a] 42, done', 'The job a [42], done']],
    ['in a link', 'The job [42](/a) is `b`', ['The job [42] is b', 'The job 42 is [b]']],
    ['in bold words', 'A **bold `c`** end', ['A [bold c] end', 'A bold [c] end']],
    ['of a picture', 'See ![a chart](/a.png) here', ['See [a chart] here']],
    ['of an address', 'See https://example.com now', ['See [https://example.com] now']],
    ['only in its own paragraph', 'The job\n\n42\n\nis done', ['[42]']],
    ['in a title', '# The job 42', ['The job [42]']],
    ['in a point', '- The job 42\n- a 42', ['The job [42]', 'a [42]']],
    ['in a cell', '| job | 42 |\n| --- | --- |\n| the job 42 | `x` |', ['[42]', 'the job [42]', '[x]']],
    ['in a note', '> [!NOTE]\n> The job 42', ['The job [42]']],
    ['after HTML', 'The <b>job</b> 42', ['The <b>job</b> [42]']],
    ['in a footnote', 'A[^1]\n\n[^1]: The job 42', ['The job [42]']],
    ['after an escape', 'The \\*job\\* &amp; 42', ['The *job* & [42]']],
  ])('%s', (_, text, wanted) => {
    expect(around(text)).toEqual(wanted);
  });

  test.each([
    ['steps', '1. **Job** 42\n2. **Job:** 42', ['Job [42]', 'Job: [42]']],
    ['pairs', '- **Job:** 42 a\n- **Job** — 42 b', ['Job: [42] a', 'Job — [42] b']],
    ['lines of pairs', '**One:** 42\n**Two:** 42', ['One: [42]\nTwo: 42', 'One: 42\nTwo: [42]']],
    ['states', '- failed: 42\n- **Passed: 42** x', ['failed: [42]', 'Passed: [42] x']],
    ['signs', '- ✅ job 42\n- ❌ 42', ['✅ job [42]', '❌ [42]']],
    [
      'files',
      '- `a.ts` (+1 −2): job 42\n- `b.ts`',
      ['a.ts (+1 −2): job [42]', '[a.ts] (+1 −2): job 42', '[b.ts]'],
    ],
    ['points', '**1. Job 42**\nis 42\n\n**2. x**', ['1. Job [42]\nis 42', '1. Job 42\nis [42]']],
    ['a log', '1764 a 42\n1765 42', ['1764 a [42]\n1765 42', '1764 a 42\n1765 [42]']],
  ])('in a form: %s', (_, text, wanted) => {
    expect(around(text)).toEqual(wanted);
  });

  test('in one line, and in a text that grows', () => {
    const seen: string[] = [];
    const format = markdownWith({
      words: [{ find: /42/, link: (_, { entry, before }) => void seen.push(`${String(entry)}: ${before}`) }],
    });
    renderToStaticMarkup(<>{format.line('The **job** 42', 'one')}</>);
    expect(seen).toEqual(['one: The job ']);
    expect(around('The job 42 is', true)).toEqual(['The job [42] is']);
    expect(around('The job 42', true)).toEqual([]);
  });

  test('each rule reads a long line in a short time', () => {
    const time = timeOf(() => {
      around('*a* 42 '.repeat(10_000));
      around(`- 42 a\n`.repeat(3000));
    });
    expect(time).toBeLessThan(5000);
  });
});

const word = (icon: boolean): MarkdownRules => ({
  words: [{ find: /Tool A/, link: () => ({ kind: 'link', iconOnly: true, ...(icon && { icon: <svg /> }) }) }],
});

const ownFiles = (address: string): string => `/files/${address}`;

describe('what a rule gives', () => {
  const never: LinkSource = { read: () => undefined, watch: () => () => undefined };

  test('a link whose source says nothing is only its words', () => {
    const markup = html('[the *report*](out/a.html) and [more](b)', {
      link: (address) => (address === 'b' ? undefined : never),
    });
    expect(markup).toContain('<p>the <em>report</em> and <a href="b">more</a></p>');
  });

  test('a picture can be a link, also in one line, and in a link it is only its words', () => {
    const rules: MarkdownRules = { image: () => ({ kind: 'link', href: '/view' }) };
    expect(html('![A chart](a.png)', rules)).toMatch(/<p><a href="\/view"[^>]*>A chart<\/a><\/p>/);
    expect(html('![](a.png)', rules)).toMatch(/>a\.png<\/a>/);
    expect(html('[See ![A chart](a.png)](/b)', rules)).toContain('<a href="/b">See A chart</a>');
    expect(renderToStaticMarkup(<>{markdownWith(rules).line('A ![chart](a.png)')}</>)).toMatch(
      /^A <a href="\/view"[^>]*>chart<\/a>$/,
    );
    // A picture itself has no place in a line.
    expect(
      renderToStaticMarkup(<>{markdownWith({ image: () => '/a.png' }).line('A ![chart](a.png)')}</>),
    ).not.toContain('<img');
    // An address that is not safe opens nothing.
    expect(
      html('![A](a.png)', { image: () => ({ kind: 'link', href: 'javascript:alert(1)' }) }),
    ).not.toContain('href');
  });

  test('a picture in a link stays, also if a rule gives the link a different form', () => {
    const picture = '<img src="/files/a.png" alt="A chart"/>';
    const text = '[![A chart](a.png)](src/app.go)';
    for (const look of [
      { kind: 'file' },
      { kind: 'file', label: 'src/app.go:12' },
      { kind: 'link', label: 'Issue 12', detail: 'open', icon: <i /> },
    ] as const) {
      const markup = html(text, {
        image: ownFiles,
        link: () => ({ ...look, href: '/open', name: 'Open app.go' }),
      });
      expect(markup).toMatch(/<p><a [^>]*href="\/open"[^>]*>/);
      expect(markup).toContain(`>${picture}</a></p>`);
      expect(markup).toContain('aria-label="Open app.go"');
      // Without a target, and before the target is known.
      expect(html(text, { image: ownFiles, link: () => look })).toContain(picture);
      expect(html(text, { image: ownFiles, link: () => never })).toContain(picture);
    }
    // A picture without words has the name of its target.
    expect(
      html('[![](a.png)](b)', {
        image: ownFiles,
        link: () => ({ kind: 'link', href: '/b', label: 'Issue 12' }),
      }),
    ).toContain('aria-label="Issue 12"');
    // A picture that is only its words is no picture.
    expect(html(text, { link: () => ({ kind: 'link', href: '/b', label: 'Issue 12' }) })).toContain(
      '>Issue 12</a>',
    );
  });

  test('a name is only for what opens something', () => {
    const name = 'Open redraw.go at line 12 of the project web';
    for (const kind of ['link', 'file'] as const) {
      expect(html('`redraw.go:12`', { code: () => ({ kind, href: '/a', name }) })).toContain(
        `aria-label="${name}"`,
      );
      expect(html('`redraw.go:12`', { code: () => ({ kind, name }) })).not.toContain('aria-label');
    }
  });

  test('a mark in the place of a word keeps the word, and without a mark the word shows', () => {
    expect(html('With Tool A.', word(true))).toContain('<span class="nd-markdown-gone nd">Tool A</span>');
    expect(html('With Tool A.', word(false))).not.toContain('nd-markdown-gone');
  });
});

const link = (): { kind: 'link'; href: string } => ({ kind: 'link', href: '/a' });

test('in a button, a line has its code and its bold words, and a link is only its words', () => {
  const { line } = markdownWith({ words: [{ find: /42/, link }], code: link, bold: link, link, image: link });
  const draw = (inButton?: boolean): string =>
    renderToStaticMarkup(
      <>{line('**Run** `ls` of 42, [the *log*](/b) and ![a chart](c.png)', undefined, inButton)}</>,
    );
  expect(draw(true)).toBe(
    '<span class="nd-part nd"><strong class="nd-markdown-strong nd">Run</strong> <code class="nd-code nd">ls</code> of 42, the <em>log</em> and a chart</span>',
  );
  expect(draw().match(/<a /g)).toHaveLength(5);
});
