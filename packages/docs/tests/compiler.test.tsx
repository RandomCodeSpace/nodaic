import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import MiniSearch from 'minisearch';
import { generate } from '../src/build.ts';
import { compile } from '../src/compiler.tsx';
import { properties } from '../src/props.ts';
import { searchOptions } from '../src/search.ts';

const config = {
  name: 'Example',
  url: 'https://example.org',
  source: 'https://github.com/example/docs/blob/main/docs',
  components: 'components',
};
let root: string;
function file(path: string, text: string) {
  const name = join(root, path);
  mkdirSync(dirname(name), { recursive: true });
  writeFileSync(name, text);
}
function output(path: string) {
  return readFileSync(join(root, 'dist', path), 'utf8');
}
const load = vi.fn(async () => () => <button type="button">Rendered</button>);
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'docs-'));
  file('docs/index.md', '# Home');
  load.mockClear();
});
afterEach(() => rmSync(root, { recursive: true }));

test('builds GitHub Markdown with headings, alerts, tables, tasks, images and external CSS', async () => {
  const source = `---
title: Home
description: First page
order: 1
---

## Start here

> [!TIP]
> See [the guide](how/guide.md#open).

- [x] ~~Finish~~

| Key | Value |
| --- | ---: |
| A | 5 |

![Mark](mark.png)

[Again][guide]

[guide]: how/guide.md

\`\`\`tsx
const x = <b>Text</b>;
\`\`\`

## Start here
`;
  file('docs/index.md', source);
  file('docs/mark.png', 'image');
  file('docs/how/guide.md', '---\norder: 2\n---\n# Guide\n\n## Open\n\nSearchable text.');
  (await generate(root, config, load, false))();
  const page = output('index.html');
  for (const part of [
    '<title>Example · ',
    'name="description" content="First page"',
    'href="https://example.org/"',
    'href="/how/guide/#open"',
    'id="start-here-1"',
    'nd-note',
    'data-tone="success"',
    'nd-table',
    '<del>Finish</del>',
    'type="checkbox"',
    'shiki-token-keyword',
    'src="/images/mark.png"',
    'rel="next"',
    'href="/index.md"',
  ])
    expect(page).toContain(part);
  expect(page).not.toMatch(/<style| style=|<b>Text/);
  expect(output('images/mark.png')).toBe('image');
  expect(output('index.md')).toBe(source);
  expect(output('how/guide/index.html')).toContain('rel="prev"');
  expect(output('404.html')).toContain('Page not found');
  const index = MiniSearch.loadJSON(output('search.json'), searchOptions);
  expect(index.search('searchable')[0]?.id).toBe('/how/guide/');
});

test('uses only separate links to trusted TSX files for live examples and tables', async () => {
  file(
    'docs/index.md',
    '# Home\n\n[Example](../examples/demo.tsx)\n\n[Type](../components/demo.tsx#DemoProps)',
  );
  file('examples/demo.tsx', 'export default function Demo(){return null;}');
  file(
    'components/demo.tsx',
    'export interface DemoProps { /** Send the `form`. */ send?:boolean; }\nexport function Demo({send=false}:DemoProps){}',
  );
  file('components/types.ts', 'export interface Row { /** The key of the row. */ id: string }');
  file('docs/types.md', '# Types\n\n[Row](../components/types.ts#Row)');
  (await generate(root, config, load, false))();
  expect(output('types/index.html')).toContain('The key of the row.');
  expect(load).toHaveBeenCalledExactlyOnceWith(join(root, 'examples/demo.tsx'));
  const html = output('index.html');
  for (const text of [
    'data-example="/examples/demo.tsx"',
    'Rendered',
    'shiki-token-keyword',
    'Send the <code>form</code>.',
    '<caption>DemoProps</caption>',
    '<code>false</code>',
    'Copy',
  ])
    expect(html).toContain(text);
});

test('gives a page the style file of a package only if an example imports it', async () => {
  file('docs/index.md', '# Home');
  file('docs/chat.md', '# Chat\n\n[Demo](../examples/chat.tsx)');
  file('docs/types.md', '# Types\n\n[Demo](../examples/types.tsx)');
  file('examples/chat.tsx', "import { Message } from '@acme/chat';\nexport default Message;");
  file('examples/types.tsx', "import type { Message } from '@acme/chat';\nexport default null;");
  (await generate(root, { ...config, styles: { '@acme/chat': '@acme/chat/styles.css' } }, load, false))();
  expect(output('chat/index.html')).toContain('href="/assets/acme-chat.css"');
  expect(output('types/index.html')).not.toContain('acme-chat');
  expect(output('index.html')).not.toContain('acme-chat');
});

test('reads properties from local types, other files and default values', () => {
  file('components/tone.ts', "export type Tone = 'info' | 'warning';");
  file(
    'components/base.ts',
    `export interface Base { /** Say what it is. */ label: string; hidden?: boolean }`,
  );
  file(
    'components/message.tsx',
    `
import { withRef } from './with-ref.ts';
import type { Base } from './base.ts';
import type { Tone } from './tone.ts';
export interface MessageProps extends Omit<Base, 'hidden'>, ComponentProps<'div'> {
  /**
   * Select a tone.
   * It is a meaning.
   */
  tone?: Tone;
  count?: number;
}
export const Message = withRef(function Message({ tone = 'info', count = Math.max(1, 2) }: MessageProps, ref) {});
`,
  );
  expect(properties(join(root, 'components/message.tsx'), 'MessageProps')).toEqual([
    { name: 'label (required)', type: 'string', initial: '', comment: 'Say what it is.' },
    {
      name: 'tone',
      type: "'info' | 'warning'",
      initial: "'info'",
      comment: 'Select a tone. It is a meaning.',
    },
    { name: 'count', type: 'number', initial: 'Math.max(1, 2)', comment: '' },
  ]);
});

test('joins the properties of a union, and Partial makes them optional', () => {
  file(
    'components/card.tsx',
    `
interface Base { /** Say what it is. */ label: string }
type One = Base & { many?: false; value?: string };
type Many = Base & { many: true; value?: readonly string[] };
export type CardProps = One | Many;
export type LooseProps = Partial<Base>;
export type Long =
  | string
  | number;
export interface LongProps { value: Long }
`,
  );
  const card = join(root, 'components/card.tsx');
  expect(properties(card, 'CardProps')).toEqual([
    { name: 'label (required)', type: 'string', initial: '', comment: 'Say what it is.' },
    { name: 'many', type: 'false | true', initial: '', comment: '' },
    { name: 'value', type: 'string | readonly string[]', initial: '', comment: '' },
  ]);
  expect(properties(card, 'LooseProps')[0]?.name).toBe('label');
  expect(properties(card, 'LongProps')[0]?.type).toBe('string | number');
});

test('renders a named static graph and a text alternative without the styles of Mermaid', async () => {
  const chart =
    'flowchart RL\n accTitle: Steps\n A[First] -->|run| B[Last]\n style A fill:red\n click A "https://example.org"';
  file('docs/index.md', '# Home\n\n```mermaid\n' + chart + '\n```');
  (await generate(root, config, load, false))();
  expect(output('index.html')).toContain('/assets/nodaic-graph.css');
  const figure = output('index.html').split('<figure')[1]?.split('</figure>')[0];
  expect(figure).toContain('aria-label="Steps"');
  expect(figure).toContain('nd-graph-line');
  expect(figure).toMatch(/First.*Goes to Last \(run\)/);
  expect(figure).not.toMatch(/ style=|<style/);
  expect(figure).toContain('<a class="nd-graph-node"');
  expect(figure).toMatch(/<a [^>]*href="https:\/\/example\.org\/?"/);
});

test('reports all bad pages, lines and corrections together', async () => {
  file(
    'docs/index.md',
    '---\ntitle: Start\nextra: false\n---\n### Jump\n\n[Missing](missing.md)\n\n![](missing.png)\n\n[Wrong](other.md#nowhere)\n\n| | B |\n| --- | --- |\n| 1 | 2 |',
  );
  file('docs/other.md', '# Other\n\n<div>unsafe</div>');
  file('docs/other/index.md', '# Duplicate');
  const error = await compile(root, config, load).then(() => '', String);
  for (const text of [
    'index.md:3: Use only',
    'index.md:5: Use a level 2',
    'index.md:7: Check the link',
    'index.md:9: Add alt',
    'index.md:9: Check the link',
    'index.md:11: Link to an existing heading',
    'index.md:13: Give each column',
    'other.md:3: Remove raw HTML',
    'same address',
  ])
    expect(error).toContain(text);
});

test.each([
  ['<script>alert(1)</script>', 'raw HTML'],
  ['<Demo />', 'raw HTML'],
  ['[bad](JaVaScRiPt:alert(1))', 'HTTP'],
  ['[bad](javascript&#x3A;alert(1))', 'HTTP'],
  ['[bad][x]\n\n[x]: data:text/html,hello', 'HTTP'],
  ['[bad](file:///secret)', 'HTTP'],
  ['![bad](https://example.net/a.png)', 'local image'],
  ['[bad](//example.net)', 'local path'],
  ['[bad](../examples/missing.tsx)', 'TSX file'],
  ['```mermaid\nsequenceDiagram\n A->>\n```', 'line 2'],
  ['```mermaid\nhello\n```', 'No diagram type'],
  ['x'.repeat(100000), 'Shorten the line'],
  ['> '.repeat(4000) + 'Text', 'nesting'],
  ['- '.repeat(80) + 'Text', 'nesting'],
])('rejects bad input %#', async (text, error) => {
  file('docs/index.md', '# Home\n\n' + text);
  await expect(compile(root, config, load)).rejects.toThrow(error);
  expect(load).not.toHaveBeenCalled();
});

test('does not follow a link out of the examples folder', async () => {
  file('docs/index.md', '# Home\n\n[Bad](../examples/outside.tsx)');
  file('other.tsx', 'throw new Error()');
  mkdirSync(join(root, 'examples'));
  symlinkSync(join(root, 'other.tsx'), join(root, 'examples/outside.tsx'));
  await expect(compile(root, config, load)).rejects.toThrow('Check the TSX file');
  expect(load).not.toHaveBeenCalled();
});

test('rejects MDX and Markdown files outside the source folder', async () => {
  file('docs/demo.mdx', '{run()}');
  file('outside.md', '# Private');
  symlinkSync(join(root, 'outside.md'), join(root, 'docs', 'secret.md'));
  const error = await compile(root, config, load).then(() => '', String);
  expect(error).toContain('demo.mdx:1: Use a Markdown file');
  expect(error).toContain('secret.md:1: Keep the Markdown file');
});

test('keeps page and image links below the public base path', async () => {
  file('docs/index.md', '# Home\n\n[See](/guide.md#read)\n\n![Mark](/icon.svg)');
  file('docs/guide.md', '# Guide\n\n## Read');
  file('public/icon.svg', '<svg/>');
  (await generate(root, { ...config, url: 'https://example.org/site/' }, load, false))();
  const html = output('index.html');
  expect(html).toContain('href="/site/guide/#read"');
  expect(html).toContain('src="/site/icon.svg" alt="Mark"');
  expect(html).toContain('href="/site/index.md"');
});

test.each(['../private.ts', './alias.ts', './sub'])(
  'keeps props imports within the configured folder for %s',
  async (specifier) => {
    file('private.ts', "export type Tone = 'private' | 'value'; export interface Base {secret: string}");
    file('components/sub/base.ts', 'export interface Local {local?: boolean}');
    symlinkSync(join(root, 'private.ts'), join(root, 'components/alias.ts'));
    file(
      'components/card.ts',
      `
    import type {Base, Tone} from '${specifier}';
    import type {Local} from './sub/base.ts';
    export interface CardProps extends Base, Local { tone?: Tone }
  `,
    );
    file('docs/index.md', '# Home\n\n[Props](../components/card.ts#CardProps)');
    (await generate(root, config, load, false))();
    const html = output('index.html');
    expect(html).toContain('<code>local</code>');
    expect(html).toContain('<code>Tone</code>');
    expect(html).not.toMatch(/private|secret/);
  },
);

test.each([
  ['Required<Partial<Base>>', ['show (required)', 'hide (required)']],
  ['Omit<Base, "hide">', ['show']],
  ['Omit<Base, "hide" | \'show\'> & {name:string}', ['name (required)']],
])('reads %s', (type, names) => {
  file('components/props.ts', `interface Base {show?: boolean; "hide"?: string} export type Props = ${type}`);
  expect(properties(join(root, 'components/props.ts'), 'Props').map((p) => p.name)).toEqual(names);
});

test('expands local and imported union members beside undefined', () => {
  file('components/tone.ts', "export type Color = 'red' | 'blue';");
  file(
    'components/props.ts',
    `import type { Color as Tone } from './tone.ts';
    type Size = 'big' | 'small';
    export interface Props { tone?: Tone | undefined; size: undefined | Size }`,
  );
  expect(properties(join(root, 'components/props.ts'), 'Props').map((p) => p.type)).toEqual([
    "'red' | 'blue' | undefined",
    "undefined | 'big' | 'small'",
  ]);
});

test.each([
  '404.html',
  'search.json',
  'index.html',
  '404.html/sub',
  'guide/index.html',
  'guide.md/sub',
  'assets/client.js',
  'icon.svg',
])('rejects conflicting output for %s before writing files', async (name) => {
  file('docs/guide/index.md', '# Guide');
  file('public/icon.svg', 'icon');
  file('docs/' + name + '.md', '# Conflict');
  await expect(generate(root, config, load, false)).rejects.toThrow(/\.md:1: Rename the page/);
});

test('reports unreferenced and duplicate footnotes after checking all references', async () => {
  file('docs/index.md', '# Home\n\n[^a]: Unused\n\n[^b]: One\n\n[^b]: Two\n\nSee [^b].');
  const errors = await compile(root, config, load).then(() => '', String);
  expect(errors).toContain('index.md:3: Reference the footnote');
  expect(errors).toContain('index.md:7: Rename the duplicate footnote');
  expect(errors).not.toContain('index.md:5:');
});

test('limits Markdown file size in bytes', async () => {
  file('docs/index.md', '# Home\n\n' + ('é'.repeat(1024) + '\n').repeat(128));
  await expect(compile(root, config, load)).rejects.toThrow('index.md:1: Limit the Markdown file to 256 KiB');
});

test('limits a table by its rendered size, including missing cells', async () => {
  const columns = Array.from({ length: 100 }, (_, i) => String(i)).join('|');
  file('docs/index.md', '# Home\n\n' + columns + '\n' + '---|'.repeat(100) + '\n' + '|x|\n'.repeat(100));
  await expect(compile(root, config, load)).rejects.toThrow('index.md:3: Limit the table to 10000 cells');
});

test('limits nested lists across lines and reports the first offending line', async () => {
  const list = Array.from({ length: 150 }, (_, i) => '  '.repeat(i) + '- item').join('\n');
  file('docs/index.md', '# Home\n\n' + list);
  await expect(compile(root, config, load)).rejects.toThrow(
    /index.md:\d+: Limit Markdown nesting to 64 levels/,
  );
});

test('reads double-quoted style imports and ignores type-only specifiers', async () => {
  file('docs/index.md', '# Home\n\n[Example](../examples/demo.tsx)');
  file('examples/demo.tsx', `import { Message } from "@acme/chat"; import {type Row} from '@acme/table';`);
  (
    await generate(
      root,
      { ...config, styles: { '@acme/chat': 'chat.css', '@acme/table': 'table.css' } },
      load,
      false,
    )
  )();
  const html = output('index.html');
  expect(html).toContain('/assets/acme-chat.css');
  expect(html).not.toContain('/assets/acme-table.css');
});

test('allows a sibling import inside the component folder', async () => {
  file('components/types/base.ts', 'export interface Base {label:string}');
  file(
    'components/control/card.ts',
    "import type {Base} from '../types/base.ts'; export interface CardProps extends Base {}",
  );
  file('docs/index.md', '# Home\n\n[Props](../components/control/card.ts#CardProps)');
  (await generate(root, config, load, false))();
  expect(output('index.html')).toContain('label (required)');
});

test('rejects a symbolic link at the entry to the property reader', () => {
  file('private.ts', 'export interface Private {secret:string}');
  mkdirSync(join(root, 'components'));
  const link = join(root, 'components/props.ts');
  symlinkSync(join(root, 'private.ts'), link);
  expect(() => properties(link, 'Private')).toThrow('inside the component folder');
});

test('rejects public folders that would replace a generated file', async () => {
  file('public/search.json/file.txt', 'text');
  await expect(generate(root, config, load, false)).rejects.toThrow('public/search.json:1: Rename');
});

test('rejects a public file that would replace an image folder', async () => {
  file('public/images', 'text');
  file('docs/photo.png', 'picture');
  file('docs/index.md', '# Home\n\n![Photo](photo.png)');
  await expect(generate(root, config, load, false)).rejects.toThrow('photo.png:1: Rename');
});

test('numbers a footnote even if the definition comes first', async () => {
  file('docs/index.md', '# Home\n\n[^first]: Text\n\nSee [^first].');
  (await generate(root, config, load, false))();
  expect(output('index.html')).toContain('id="docs:note1"');
  expect(output('index.html')).toContain('href="#docs:note1"');
});

test('does not count list markers inside code or in a horizontal rule', async () => {
  file(
    'docs/index.md',
    [
      '# Home',
      '',
      '```',
      '- '.repeat(80) + 'item',
      '> '.repeat(80) + 'item',
      '```',
      '',
      '* '.repeat(80),
      '',
      ' '.repeat(132) + '- text',
    ].join('\n'),
  );
  const { pages } = await compile(root, config, load);
  expect(pages[0]?.tree.children.map((node) => node.type)).toEqual([
    'heading',
    'code',
    'thematicBreak',
    'code',
  ]);
});

test('allows a table of exactly 10000 cells', async () => {
  const columns = Array.from({ length: 100 }, (_, i) => String(i)).join('|');
  file('docs/index.md', '# Home\n\n' + columns + '\n' + '---|'.repeat(100) + '\n' + '|x|\n'.repeat(99));
  await expect(compile(root, config, load)).resolves.toBeDefined();
});

test('allows a Markdown file of exactly 256 KiB', async () => {
  file('docs/index.md', '# Home\n\n' + ('a'.repeat(1023) + '\n').repeat(255) + 'a'.repeat(1016));
  await expect(compile(root, config, load)).resolves.toBeDefined();
});
