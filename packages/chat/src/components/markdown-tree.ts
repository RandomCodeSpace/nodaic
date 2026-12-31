import type { Nodes, PhrasingContent, Root, RootContent } from 'mdast';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfmFromMarkdown } from 'mdast-util-gfm';
import { gfm } from 'micromark-extension-gfm';
import type { MarkdownBlock } from './markdown-cut.ts';
import { mathSyntax, mathTree } from './markdown-math.ts';
import { isTooDense } from './markdown-structure.ts';
import { shape } from './markdown-shape.ts';

const options = { extensions: [gfm(), mathSyntax], mdastExtensions: [gfmFromMarkdown(), mathTree] };
const withoutMath = { extensions: [gfm()], mdastExtensions: [gfmFromMarkdown()] };

/** For one line: no block, no HTML and no formula. These signs stay a text. */
const lineOptions = {
  extensions: [
    gfm(),
    {
      disable: {
        null: [
          'blockQuote',
          'codeFenced',
          'codeIndented',
          'definition',
          'gfmFootnoteDefinition',
          'headingAtx',
          'htmlFlow',
          'htmlText',
          'list',
          'setextUnderline',
          'table',
          'thematicBreak',
        ],
      },
    },
  ],
  mdastExtensions: [gfmFromMarkdown()],
};

/** In one line without these signs, there is only text. Most paragraphs need no parser. */
const hasSigns = /[\\`*_~[\]<&$@\n]|:\/|www\./i;

const placeOf = (offset: number): NonNullable<Nodes['position']>['start'] => ({ line: 1, column: 1, offset });

const asText = (value: string): Root => ({
  type: 'root',
  children: [
    {
      type: 'paragraph',
      children: [
        {
          type: 'text',
          value: value.trim(),
          position: { start: placeOf(0), end: placeOf(value.length) },
        },
      ],
    },
  ],
});

/**
 * The tree of a part of a text. `labels` are the labels of addresses and footnotes that other parts define, as the text writes
 * them. The parser knows a `[label]` only with its definition, so these stand before the text.
 */
function read(
  source: string,
  labels: readonly string[] = [],
  noFormulas = false,
): { root: Root; from: number } {
  const known = labels.length > 0 ? `${labels.map((label) => `[${label}]: x`).join('\n')}\n***\n` : '';
  try {
    const root = fromMarkdown(known + source, noFormulas ? withoutMath : options);
    if (known)
      root.children = root.children.filter(({ position }) => (position?.start.offset ?? 0) >= known.length);
    return { root, from: known.length };
  } catch {
    // Thousands of signs in each other: more than a function can call itself.
    return { root: asText(source), from: 0 };
  }
}

/** A longer text is no line, and it is drawn as it is. */
const mostLetters = 20_000;
const emptyLine: readonly PhrasingContent[] = [];

/** The parts of a text that is only one line. A new line in it is a space. */
export function lineOf(text: string): readonly PhrasingContent[] {
  const line = text
    .split('\n')
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' ');
  let root = asText(line);
  if (line.length <= mostLetters && hasSigns.test(line) && !isTooDense(line))
    try {
      root = fromMarkdown(line, lineOptions);
    } catch {
      // As in `read`
    }
  const [first] = root.children;
  return first?.type === 'paragraph' ? first.children : emptyLine;
}

export interface BlockTree {
  root: Root;
  /** An element that ends here or later can still grow. */
  end: number;
}

function parse(block: MarkdownBlock): BlockTree {
  const { source, end, isPlain, kind, labels, noFormulas } = block;
  if (isPlain || (kind === 'text' && !hasSigns.test(source))) return { root: asText(source), end };
  const { root, from } = read(source, labels, noFormulas);
  shape(root, noFormulas);
  return { root, end: from + end };
}

/** The start of a formula in a line, of a block of it, or of code that is one */
const formulaStart = /\$\$|\\[([]|(?:`{3}|~{3})[ \t]*math/;
const bare = new WeakMap<MarkdownBlock, MarkdownBlock>();

/** The same block as a text without formulas: "$$" stays as a person wrote it. */
export function withoutFormulas(block: MarkdownBlock): MarkdownBlock {
  const { source, notes } = block;
  if (!notes && !formulaStart.test(source)) return block;
  const made =
    bare.get(block) ??
    (notes
      ? {
          ...block,
          notes: notes.map(({ id, number, marks, block: note }) => ({
            id,
            number,
            marks,
            block: withoutFormulas(note),
          })),
        }
      : { ...block, noFormulas: true });
  bare.set(block, made);
  return made;
}

const trees = new WeakMap<MarkdownBlock, BlockTree>();
const holders = new WeakMap<MarkdownBlock, number>();

/** The tree of a block. It is made when the block draws for the first time. */
export function treeOf(block: MarkdownBlock): BlockTree {
  const tree = trees.get(block) ?? parse(block);
  trees.set(block, tree);
  return tree;
}

/** Keeps the tree while a part of the page shows it. A tree needs much more memory than its text. */
export function holdTree(block: MarkdownBlock): () => void {
  holders.set(block, (holders.get(block) ?? 0) + 1);
  return () => {
    const rest = (holders.get(block) ?? 1) - 1;
    holders.set(block, rest);
    if (rest === 0) trees.delete(block);
  };
}

export function walk(node: Nodes, visit: (node: Nodes) => void): void {
  const open: Nodes[] = [node];
  for (let next = open.pop(); next; next = open.pop()) {
    visit(next);
    if ('children' in next) open.push(...next.children.toReversed());
  }
}

export interface Address {
  url: string;
  title?: string | undefined;
}

export interface Definitions {
  links: ReadonlyMap<string, Address>;
  /** The names of its footnotes */
  notes: ReadonlySet<string>;
  /** The part has nothing else, so it draws nothing. */
  isAll: boolean;
}

const isDefinition = (node: RootContent): boolean =>
  node.type === 'definition' || node.type === 'footnoteDefinition';

/** `[label]: address "title"` in one line. A list of sources at the end of an answer has only such lines. */
const simple = /^ {0,3}\[((?!\^)[^[\]\\\n]+)\]: *([^\s<\\&()]+)(?: +"([^"\\&\n]*)")? *$/;
export const nameOfLabel = (label: string): string =>
  label.replaceAll(/\s+/g, ' ').trim().toLowerCase().toUpperCase().toLowerCase();

/** The addresses and the footnotes that a part of the text gives to all parts. The first one with a label counts. */
export function definitionsIn(source: string): Definitions {
  const links = new Map<string, Address>();
  const notes = new Set<string>();
  if (!source.includes(']:')) return { links, notes, isAll: false };
  const lines = source.split('\n').map((line) => simple.exec(line) ?? []);
  if (lines.every(([, label = '']) => label.trim() !== '')) {
    for (const [, label = '', url = '', title] of lines) {
      const id = nameOfLabel(label);
      if (!links.has(id)) links.set(id, { url, title });
    }
    return { links, notes, isAll: true };
  }
  const { root } = read(source);
  walk(root, (node) => {
    if (node.type === 'definition' && !links.has(node.identifier))
      links.set(node.identifier, { url: node.url, title: node.title ?? undefined });
    if (node.type === 'footnoteDefinition') notes.add(node.identifier);
  });
  return { links, notes, isAll: root.children.every(isDefinition) };
}

/** The footnotes that a part names, in their order. */
export function noteMarksIn(source: string, labels: readonly string[]): string[] {
  const marks: string[] = [];
  walk(read(source, labels).root, (node) => {
    if (node.type === 'footnoteReference') marks.push(node.identifier);
  });
  return marks;
}
