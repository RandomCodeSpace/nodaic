import type { Nodes } from 'mdast';
import type { MarkdownBlock } from './markdown-cut.ts';
import { languageOf, mathLanguage } from './markdown-shape.ts';
import { treeOf } from './markdown-tree.ts';
import type { TextBlock } from './text-format.ts';

// The words of a block for "Find". Most blocks need no parser: 500 KB would need more than a second.

/** With one of these signs, only the parser knows what a person sees. */
const needsTree = /[\\&<]|\$\$|\[\^|\]\[|\]:|``|`[^`*_~[]*[*_~[][^`]*`|^(?: {4}|\t)|~{3}/m;
/** The start of a line that has no words: quotes, lists, tasks, titles */
const lineStart =
  /^[ \t]*(?:>[ \t]?|(?:[-+*]|\d{1,9}[.)])(?:[ \t]+|$)(?:\[[ xX]\][ \t]+)?|#{1,6}(?:[ \t]+|$))+/gm;
const lineOfSigns = /^(?:(?=[^\n-]*-)[ \t|:-]+|[ \t]*(?:(?:[-*_][ \t]*){3,}|=+))$/gm;
const link = /!?\[([^[\]]*)\]\([^()\s]*(?:\s+"[^"]*")?\)/g;
/** Not the star of `2 * 3`, and not the line in `snake_case` */
const marks = /(?<!\w)[*_]{1,3}(?=\S)|(?<=\S)[*_]{1,3}(?!\w)|\*\*|~~|`/g;

export function wordsIn(node: Nodes): string {
  if (node.type === 'code') return `${node.lang ?? ''}\n${node.value}`;
  if ('value' in node) return node.value;
  if (node.type === 'image' || node.type === 'imageReference') return node.alt ?? '';
  if (node.type === 'break') return '\n';
  if (!('children' in node)) return '';
  // The page has no cells after the last column.
  if (node.type === 'table')
    return node.children
      .flatMap((row) => row.children.slice(0, node.align?.length ?? row.children.length).map(wordsIn))
      .join('\n');
  // Two parts of a line belong together, and two blocks do not.
  const isLine = /^(?:paragraph|heading|strong|emphasis|delete|link|linkReference|tableCell)$/.test(
    node.type,
  );
  return node.children.map(wordsIn).join(isLine ? '' : '\n');
}

function read(block: MarkdownBlock): string {
  const { source, kind, notes, isPlain, noFormulas } = block;
  if (notes) return notes.map((note) => seenWords(note.block)).join('\n');
  if (isPlain) return source;
  if (kind === 'fence' && /^ {0,3}(?:`{3}|~{3})/.test(source)) {
    const lines = source.split('\n');
    const [first = '', ...code] = lines;
    if (/^ {0,3}(?:`{3,}|~{3,})\s*$/.test(code.at(-1) ?? '')) code.pop();
    const language = /^\W*([^\s{]*)/.exec(first)?.[1] ?? '';
    // A formula has no line for its language.
    return [noFormulas !== true && languageOf(language) === mathLanguage ? '' : language, ...code].join('\n');
  }
  if (needsTree.test(source)) return wordsIn(treeOf(block).root);
  return source
    .replaceAll(lineOfSigns, '')
    .replaceAll(lineStart, '')
    .replaceAll(link, '$1')
    .replaceAll(kind === 'table' ? /\|/g : /$^/g, '\n')
    .replaceAll(marks, '');
}

const known = new WeakMap<TextBlock, string>();

/** The words of a block as a person sees them, without a layout. */
export function seenWords(given: TextBlock): string {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it is always a block of the own `cut`
  const words = known.get(given) ?? read(given as MarkdownBlock);
  known.set(given, words);
  return words;
}
