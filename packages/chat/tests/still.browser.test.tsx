import { FileIcon, FileLink, Link, TerminalIcon } from '@nodaic/ui';
import { still } from '@nodaic/ui/internal';
import type { ReactElement } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { drawBlock, stillOf } from '../src/components/markdown-block.tsx';
import { cut, type MarkdownBlock } from '../src/components/markdown-cut.ts';
import { markdownEnglish as words } from '../src/components/markdown-words.tsx';
import { Markdown, MarkdownProvider, markdownWith, type MarkdownRules } from '../src/markdown.ts';
import { Conversation, type Entry } from '../src/next.ts';
import { htmlText, texts } from './markdown-texts.ts';
import './setup.ts';

const place = { entry: undefined };
const rules: MarkdownRules = {
  link: (address, text) =>
    address.startsWith('/tmp') ? { kind: 'file', href: '/files', label: text, detail: 'new' } : undefined,
  code: (text) =>
    /\.\w+(?::\d+)?$/.test(text) ? { kind: 'file', href: `/files/${encodeURIComponent(text)}` } : undefined,
  words: [
    {
      find: /#(\d+)/,
      link: ([, number]) => ({
        kind: 'link',
        href: `/pull/${number ?? ''}`,
        detail: 'open',
        icon: <FileIcon />,
      }),
    },
  ],
};
const more = {
  files:
    'See `src/app.ts:25` and `packages/a-very-long-folder/with/many/parts/of-a-path/component.tsx:25-30`, [the report](/tmp/report.md), #72 and **#73 & <b>**.',
  signs:
    'A "quote", a <tag attribute="1"> & an &amp; entity, \' and `<script>alert(1)</script>`.\n\n- [x] done\n- [ ] open',
  links:
    '[x](https://example.com/?a=1&b="2" "a \\"title\\" <b>") <https://example.com> [no](javascript:alert(1))',
};
const blocksOf = (text: string): readonly MarkdownBlock[] => cut(text, false).blocks;

async function byReact(element: ReactElement): Promise<Element | null> {
  const screen = await render(element);
  const drawn = screen.container.firstElementChild?.cloneNode(true) ?? null;
  await screen.unmount();
  return drawn instanceof Element ? drawn : null;
}

describe('a block that is complete', () => {
  test.each(Object.entries({ ...texts, html: htmlText, ...more }))(
    'is the same as from React: %s',
    async (_, text) => {
      for (const block of blocksOf(text)) {
        const made = stillOf(block, { rules, words, locale: 'en', place });
        if (!made) continue;
        const own = document.createElement(made.tag);
        made.fill(own);
        // From React, a press has no attribute.
        for (const press of own.querySelectorAll('[data-nd-press]')) press.removeAttribute('data-nd-press');
        const wanted = await byReact(drawBlock(block, { rules, words, locale: 'en', place }));
        // `isEqualNode` also compares the texts and all attributes.
        const same = document.createElement(made.tag);
        same.append(...(wanted?.childNodes ?? []));
        expect(own.isEqualNode(same), `${own.textContent}\n${same.textContent}`).toBe(true);
      }
    },
  );

  test('needs no React for most kinds, and a part with hooks does', () => {
    const text = `${more.files}\n\n- a\n- b\n\n> c\n\n# d\n\n\`\`\`ts\ne\n\`\`\``;
    expect(blocksOf(text).map((block) => stillOf(block, { rules, words, locale: 'en', place })?.tag)).toEqual(
      ['p', 'ul', 'blockquote', 'h1', undefined],
    );
    const pure = new Set<unknown>([FileLink, Link]);
    const made = still(<FileLink path="a.ts" waiting icon={<TerminalIcon />} />, pure);
    const own = document.createElement('p');
    made?.fill(own);
    expect(own.querySelector('[data-icon]')).not.toBeNull();
    expect(still(<Markdown text="a" />, pure)).toBeUndefined();
    // A drawing of the application has a different namespace.
    expect(still(<svg strokeWidth={2} />, pure)).toBeUndefined();
    // It would need a listener of its own.
    expect(still(<i onMouseEnter={() => undefined} />, pure)).toBeUndefined();
  });

  test('a press calls the rule of the application, with the mouse and with a key', async () => {
    const open = vi.fn<(path: string) => void>();
    const pressed: MarkdownRules = { code: (path) => ({ kind: 'file', onOpen: () => open(path) }) };
    await render(<Markdown text={'Read `a.ts` and\n`b.ts`.\n\n1. `c.ts`'} rules={pressed} />);
    await page.getByRole('button', { name: 'b.ts' }).click();
    page.getByRole('button', { name: 'c.ts' }).element().focus();
    await userEvent.keyboard('{Enter}');
    expect(open.mock.calls).toEqual([['b.ts'], ['c.ts']]);
  });

  test('keeps its nodes, also when it grew until now', async () => {
    const screen = await render(<Markdown text="One **two" growing />);
    const paragraph = screen.container.querySelector('p');
    await screen.rerender(<Markdown text="One **two** three" growing={false} />);
    expect(screen.container.querySelector('p')).toBe(paragraph);
    expect(paragraph?.textContent).toBe('One two three');
    const done = await render(<Markdown text="Four **five**" />);
    const strong = done.container.querySelector('strong');
    await done.rerender(<Markdown text="Four **five**" className="other" />);
    expect(done.container.querySelector('strong')).toBe(strong);
  });

  test('is ready at the next visit, with new entries and one format for pages with different rules', async () => {
    const answers = vi.fn(() => undefined);
    // An application has these outside of its components.
    const format = markdownWith({ lineBreaks: true });
    const pages = ['one', 'two'].map((name): [string, MarkdownRules] => [name, { code: answers }]);
    const visit = async ([name, own]: [string, MarkdownRules]): Promise<number> => {
      answers.mockClear();
      const entries: Entry[] = [{ kind: 'answer', id: name, text: `The file \`${name}.ts\` is new.` }];
      const screen = await render(
        <MarkdownProvider rules={own}>
          <Conversation entries={entries} format={format} />
        </MarkdownProvider>,
      );
      await expect.element(page.getByText(`${name}.ts`)).toBeVisible();
      await screen.unmount();
      return answers.mock.calls.length;
    };
    const calls: number[] = [];
    for (const each of [...pages, ...pages, ...pages]) calls.push(await visit(each));
    expect(calls.slice(0, 2).every((count) => count > 0)).toBe(true);
    expect(calls.slice(2)).toEqual([0, 0, 0, 0]);
  });
});
