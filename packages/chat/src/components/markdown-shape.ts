import type { Blockquote, Html, Nodes, Paragraph, Parent, Root, RootContent } from 'mdast';

// The one place that changes the tree of a block before it draws. The forms of a list are in `markdown-forms.ts`: they depend
// on the rules of the application, and the tree does not.

export const alertKinds = [
  'note',
  'tip',
  'important',
  'warning',
  'caution',
  // GitHub does not have these two, but assistants write them.
  'question',
  'blocker',
] as const;
export type AlertKind = (typeof alertKinds)[number];

export interface AlertNode extends Parent {
  type: 'alert';
  kind: AlertKind;
  children: Blockquote['children'];
}

declare module 'mdast' {
  interface RootContentMap {
    alert: AlertNode;
  }
  interface BlockContentMap {
    alert: AlertNode;
  }
}

const comments = /<!--[^]*?(?:-->|$)/g;

/** HTML is never an element. A comment goes away, and all other HTML is a text. */
function htmlOf({ value, position }: Html, isBlock: boolean): RootContent | undefined {
  const text = { type: 'text', value: value.replaceAll(comments, ''), position } as const;
  if (text.value.trim() === '' && value.includes('<!--')) return undefined;
  return isBlock ? { type: 'paragraph', children: [text] } : text;
}

/** `> [!NOTE]` in a line of its own, as on GitHub */
function alertOf(quote: Blockquote): AlertNode | undefined {
  const [first, ...rest] = quote.children;
  const text = first?.type === 'paragraph' ? first.children[0] : undefined;
  if (first?.type !== 'paragraph' || text?.type !== 'text') return undefined;
  const [all, name] = /^\[!([a-z]+)\][ \t]*(?:\n|$)/i.exec(text.value) ?? [];
  const kind = alertKinds.find((one) => one === name?.toLowerCase());
  if (all === undefined || !kind) return undefined;
  const value = text.value.slice(all.length);
  // A line break after the sign is a part of the paragraph.
  const others = first.children.slice(first.children[1]?.type === 'break' && value === '' ? 2 : 1);
  const children = value ? [{ ...text, value }, ...others] : others;
  return {
    type: 'alert',
    kind,
    children: children.length > 0 ? [{ ...first, children }, ...rest] : rest,
  };
}

/** A formula alone in its paragraph is a block. */
function formulaOf({ children: [only, more] }: Paragraph): RootContent | undefined {
  return only?.type === 'inlineMath' && !more ? { type: 'math', value: only.value } : undefined;
}

/** The language of a block of code that is a formula, as on GitHub */
export const mathLanguage = 'math';

/** The name of a language in small letters, without what stands after it, for example the lines in "suggestion:-0+1". */
export const languageOf = (lang: string | null | undefined): string =>
  (/^[^\s{:]+/.exec(lang ?? '')?.[0] ?? '').toLowerCase();

function changed(node: RootContent, isBlock: boolean, noFormulas: boolean): RootContent | undefined {
  if (node.type === 'code' && !noFormulas && languageOf(node.lang) === mathLanguage)
    return { type: 'math', value: node.value, position: node.position, isCode: true };
  if (node.type === 'html') return htmlOf(node, isBlock);
  if (node.type === 'paragraph') return formulaOf(node) ?? node;
  if (node.type === 'blockquote') return alertOf(node) ?? node;
  return node;
}

export function shape(root: Root, noFormulas = false): void {
  const open: Nodes[] = [root];
  for (let parent = open.pop(); parent; parent = open.pop()) {
    if (!('children' in parent)) continue;
    const isBlock = /^(?:root|blockquote|listItem|alert|footnoteDefinition)$/.test(parent.type);
    const children: RootContent[] = [];
    for (const node of parent.children) {
      const next = changed(node, isBlock, noFormulas);
      if (next) children.push(next);
      if (next && 'children' in next) open.push(next);
    }
    // Each change gives a node that its place permits.
    parent.children = children as typeof parent.children;
  }
}
