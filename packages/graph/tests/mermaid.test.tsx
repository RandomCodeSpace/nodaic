import { detectType, parse, render } from 'pele';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { MermaidPicture } from '../src/mermaid/index.ts';
import { svgToReact } from '../src/mermaid/svg.tsx';
import { samples } from './mermaid-samples.ts';
import { timeOf } from '../../ui/tests/time.ts';

const html = (text: string): string => renderToStaticMarkup(<MermaidPicture text={text} />);
const drawn = (text: string): string => html(text).split('<figcaption')[0] ?? '';

function count(source: string): Record<string, number> {
  const tags: Record<string, number> = {};
  for (const [, tag = ''] of source.matchAll(/<([a-zA-Z]+)/g)) tags[tag] = (tags[tag] ?? 0) + 1;
  return tags;
}

describe.each(Object.entries(samples))('%s', (kind, text) => {
  test('is in the HTML without a style, a script or a color of its own', () => {
    expect(detectType(text)).toBe(kind);
    const page = html(text);
    expect(page).toMatch(/^<figure class="nd-graph-picture/);
    expect(page).not.toMatch(/ style=|<style|<script|<image|<foreignObject style| on\w+=/);
    const colors = [...page.matchAll(/ (?:fill|stroke|stop-color)="([^"]*)"/g)].map(([, value]) => value);
    expect(colors.filter((value) => !/^(?:var\(|none$|currentColor$|url\(#)/.test(value ?? ''))).toEqual([]);
  });

  test('loses nothing of the drawing', () => {
    if (kind === 'flowchart') return;
    const { svg } = render(parse(text), { images: false, idPrefix: 'a' });
    // After the frame, and before the text for a screen reader.
    const inside = html(text).split('class="nd-mermaid-drawing nd"')[1]?.split('<figcaption')[0] ?? '';
    const expected = count(svg);
    if (expected['svg'] === 1) delete expected['svg'];
    else expected['svg'] = (expected['svg'] ?? 0) - 1;
    expect(count(inside)).toEqual(expected);
  });
});

describe('a text from a person that wants to do harm', () => {
  test.each([
    ['a tag in a label', 'sequenceDiagram\n A->>B: <img src=x onerror=alert(1)><script>alert(1)</script>'],
    ['a tag with entities', 'sequenceDiagram\n A->>B: &lt;script&gt;alert(1)&lt;/script&gt;'],
    ['the end of an attribute', 'classDiagram\n class A["x\\" onload=\\"alert(1)"]'],
    ['a link that runs code', 'classDiagram\n class A\n link A "javascript:alert(1)" "x"'],
    ['a hidden link that runs code', 'classDiagram\n class A\n link A "java\tscript:alert(1)" "x"'],
    ['a link with data', 'classDiagram\n class A\n link A "data:text/html,<script>alert(1)</script>"'],
    [
      'a theme with an address',
      '%%{init: {"themeCSS":"*{background:url(https://evil.example)}","fontFamily":"x;background:url(https://evil.example)","themeVariables":{"primaryColor":"red\\"><script>alert(1)</script>"}}}%%\nsequenceDiagram\n A->>B: hi',
    ],
    [
      'a style with an address',
      'stateDiagram-v2\n [*] --> A\n classDef x fill:url(https://evil.example),background-image:url(https://evil.example)\n class A x',
    ],
  ])('%s', (_, text) => {
    let page = '';
    try {
      page = drawn(text);
    } catch {
      // An error is good too: then nothing is in the page.
    }
    expect(page).not.toMatch(
      /<script|<img|<image|<iframe|<foreignObject|<style| style=| on\w+=|evil\.example/i,
    );
    expect(page).not.toMatch(/(?:href|src)="(?!https:|http:|mailto:)/i);
  });

  test('a good link stays, and does not say where the user was', () => {
    const page = drawn('classDiagram\n class A\n link A "https://example.org/a?b=1&c=2" "Read"');
    expect(page).toContain('href="https://example.org/a?b=1&amp;c=2"');
    expect(page).toContain('target="_blank" rel="noopener noreferrer"');
    // A picture hides its links from a screen reader.
    expect(page).toContain('role="group"');
  });

  test.each([
    ['class', (href: string) => `classDiagram\n class A\n click A href "${href}"`],
    ['state', (href: string) => `stateDiagram-v2\n [*] --> A\n click A href "${href}"`],
    ['sequence', (href: string) => `sequenceDiagram\n participant A\n link A: Read @ ${href}\n A->>A: x`],
    ['gantt', (href: string) => `gantt\n section S\n A :a1, 2024-01-01, 3d\n click a1 href "${href}"`],
    ['er', (href: string) => `erDiagram\n A ||--o{ B : "[x](${href})"`],
  ])('an address in the application is never a link: %s', (_, textWith) => {
    const pages = ['/api/logout', '//example.org/x', '?a=b', '#top', 'https://a@example.org'].map((href) => {
      try {
        return drawn(textWith(href));
      } catch {
        return '';
      }
    });
    for (const page of pages) expect(page).not.toMatch(/<a |href=/);
    expect(pages.some((page) => page !== '')).toBe(true);
  });

  test('the parser completes an address with one slash, so it is not in the application', () => {
    const page = drawn('classDiagram\n class A\n click A href "https:/x"');
    expect(page).toContain('href="https://x/" target="_blank"');
  });

  test('the colors of an author do not come in, because they fit only one background', () => {
    const text =
      'stateDiagram-v2\n [*] --> A\n classDef hot fill:#f00,color:#fff\n class A hot\n style A fill:#0f0';
    expect(drawn(text)).not.toMatch(/#f00|#fff|#0f0/);
  });

  test('a fault says its line, also after a color', () => {
    expect(() => html('stateDiagram-v2\n classDef hot fill:#f00\n [*] --> --> A')).toThrow(/line 3/);
  });

  test('a very large diagram stops with an error', () => {
    const large = `sequenceDiagram\n${' A->>B: hello\n'.repeat(200_000)}`;
    const time = timeOf(() => {
      expect(() => html(large)).toThrow();
    });
    expect(time).toBeLessThan(2000);
  });
});

describe('svgToReact', () => {
  test('takes only what it knows', () => {
    const page = renderToStaticMarkup(
      <svg>
        {svgToReact(
          '<svg><g onclick="alert(1)" class="a" fill="url(https://evil.example/x)" stroke="url(#ok) var(--a)"><script>alert(1)</script><foreignObject><b>no</b></foreignObject><use href="#x"/><text x="1" style="fill:url(//evil.example);font-weight:bold">a &lt; b &#38; c</text></g></svg>',
        )}
      </svg>,
    );
    expect(page).toBe(
      '<svg><g class="a" stroke="url(#ok) var(--a)"><text x="1">a &lt; b &amp; c</text></g></svg>',
    );
  });
});
