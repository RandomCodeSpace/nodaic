// It loads later: the code of highlight.js for the usual languages.
import type { CodeKind, CodeToken } from '@nodaic/ui';
import highlighter from 'highlight.js/lib/common';
import dockerfile from 'highlight.js/lib/languages/dockerfile';

highlighter.registerLanguage('dockerfile', dockerfile);

/** What each part is for highlight.js, and here. A part that is not in the list has the color of the text. */
const kinds: Readonly<Record<string, CodeKind>> = {
  comment: 'comment',
  quote: 'comment',
  meta: 'comment',
  keyword: 'keyword',
  'selector-tag': 'keyword',
  doctag: 'keyword',
  name: 'keyword',
  tag: 'keyword',
  string: 'string',
  regexp: 'string',
  symbol: 'string',
  'template-tag': 'string',
  bullet: 'string',
  char: 'string',
  number: 'number',
  literal: 'number',
  link: 'number',
  attr: 'name',
  attribute: 'name',
  variable: 'name',
  'template-variable': 'name',
  property: 'name',
  built_in: 'name',
  type: 'name',
  params: 'name',
  'selector-class': 'name',
  'selector-id': 'name',
  'selector-attr': 'name',
  'selector-pseudo': 'name',
  title: 'heading',
  section: 'heading',
  strong: 'heading',
  addition: 'added',
  deletion: 'removed',
};

/** The tree of highlight.js. Its types do not have it. */
interface Part {
  scope?: string;
  children: (Part | string)[];
}

/** The code as lines with colors, or nothing for a language that is not here. */
export function colorsOf(code: string, language: string): CodeToken[][] | undefined {
  if (!highlighter.getLanguage(language)) return undefined;
  const result = highlighter.highlight(code, { language, ignoreIllegals: true });
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion, no-underscore-dangle -- see `Part`
  const { rootNode } = result._emitter as unknown as { rootNode: Part };
  const lines: CodeToken[][] = [[]];
  const add = (text: string, kind: CodeKind | undefined): void => {
    if (text === '') return;
    const line = lines.at(-1) ?? [];
    const last = line.at(-1);
    if (last && last.kind === kind) last.text += text;
    else line.push(kind ? { text, kind } : { text });
  };
  const read = (part: Part, around: CodeKind | undefined): void => {
    // `title.function` is a title.
    const kind = kinds[part.scope?.split('.')[0] ?? ''] ?? around;
    for (const child of part.children) {
      if (typeof child !== 'string') read(child, kind);
      else
        for (const [at, text] of child.split('\n').entries()) {
          if (at > 0) lines.push([]);
          add(text, kind);
        }
    }
  };
  read(rootNode, undefined);
  return lines;
}
