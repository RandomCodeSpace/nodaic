import type { Definition, Nodes, Root } from 'mdast';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfmFromMarkdown } from 'mdast-util-gfm';
import { toString } from 'mdast-util-to-string';
import { gfm, type Extension } from 'micromark-extension-gfm';
import { isMap, isScalar, LineCounter, parseDocument } from 'yaml';

type Report = (line: number, message: string) => void;

function metadata(lines: string[], report: Report) {
  const meta = { title: '', description: '', order: 0 };
  if (lines[0] !== '---') return meta;
  const end = lines.indexOf('---', 1);
  if (end < 0) {
    report(1, 'End the front matter with ---.');
    return meta;
  }
  const lineCounter = new LineCounter();
  const doc = parseDocument(lines.slice(1, end).join('\n'), { lineCounter, prettyErrors: false });
  for (const error of [...doc.errors, ...doc.warnings])
    report(lineCounter.linePos(error.pos[0]).line + 1, 'Fix the YAML. ' + error.message);
  if (isMap(doc.contents)) {
    for (const { key, value } of doc.contents.items) {
      const line = lineCounter.linePos(isScalar(key) ? (key.range?.[0] ?? 0) : 0).line + 1;
      const name: unknown = isScalar(key) ? key.value : undefined;
      const data: unknown = isScalar(value) ? value.value : undefined;
      if (name === 'title' || name === 'description') {
        if (typeof data === 'string' && data.trim()) meta[name] = data.trim();
        else report(line, 'Give ' + name + ' a text value.');
      } else if (name === 'order') {
        if (typeof data === 'number' && Number.isFinite(data)) meta.order = data;
        else report(line, 'Use a number for order.');
      } else report(line, 'Use only title, description and order in the front matter.');
    }
  } else report(2, 'Use a YAML map for the front matter.');
  // Keep source line numbers for the Markdown parser.
  lines.fill('', 0, end + 1);
  return meta;
}

const nesting = 'Limit Markdown nesting to 64 levels.';

class NestingError extends Error {
  readonly line: number;

  constructor(line: number) {
    super(nesting);
    this.line = line;
  }
}

/** Stop the parser before it builds a long stack of containers. Count real prefixes, not code. */
const containers: Extension['document'] = {};
for (const marker of '>+-*0123456789') {
  containers[marker.charCodeAt(0)] = {
    tokenize(_effects, _ok, skip) {
      const { line } = this.now();
      let depth = 0;
      for (let i = this.events.length - 1; i >= 0; i--) {
        const event = this.events[i];
        if (!event || event[1].start.line !== line) break;
        if (event[0] !== 'enter') continue;
        const { type } = event[1];
        if (type === 'blockQuotePrefix') depth++;
        // A list and its item are two levels in the tree.
        if (type === 'listItemIndent' || type === 'listItemPrefix') depth += 2;
        if (depth >= 64) throw new NestingError(line);
      }
      return skip;
    },
  };
}

export function parsePage(file: string, source: string, issues: string[]) {
  const report: Report = (line, message) => issues.push(file + ':' + String(line) + ': ' + message);
  const lines = source.split(/\r\n?|\n/);
  const bad = lines.findIndex((line) => line.length > 16384);
  let tree: Root = { type: 'root', children: [] };
  let meta = { title: '', description: '', order: 0 };
  try {
    if (bad >= 0) report(bad + 1, 'Shorten the line to 16384 characters.');
    else {
      meta = metadata(lines, report);
      tree = fromMarkdown(lines.join('\n'), {
        extensions: [gfm(), { document: containers }],
        mdastExtensions: [gfmFromMarkdown()],
      });
    }
  } catch (error) {
    if (error instanceof NestingError) report(error.line, error.message);
    else report(1, 'Check the Markdown and reduce the nesting.');
  }
  const definitions = new Map<string, Definition>();
  const headings: { id: string; title: string; level: number }[] = [];
  const ids = new Map<Nodes, string>();
  // Keep the visible text in local anchors. Give repeated headings a numeric suffix.
  const used = new Map<string, number>();
  function anchor(text: string) {
    const base = text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\p{M}_ -]/gu, '')
      .replaceAll(' ', '-');
    let id = base;
    let count = used.get(base) ?? 0;
    while (used.has(id)) id = base + '-' + String(++count);
    used.set(base, count);
    used.set(id, 0);
    return id;
  }
  const first = tree.children[0];
  const hasTitle = first?.type === 'heading' && first.depth === 1;
  const title = meta.title || (hasTitle ? toString(first) : '');
  if (!title && tree.position) report(1, 'Add a title in the front matter or start with a level 1 heading.');
  const titleId = anchor(hasTitle ? toString(first) : title);
  let level = 1;
  function inspect(node: Nodes, depth: number): void {
    const line = node.position?.start.line ?? 1;
    if (depth > 64) {
      report(line, nesting);
      if ('children' in node) node.children = [];
      return;
    }
    if (node.type === 'table') {
      // A short row still produces a cell for every column in the header.
      const width = node.children[0]?.children.length ?? 0;
      const cells = node.children.reduce((total, row) => total + Math.max(width, row.children.length), 0);
      if (cells > 10000) {
        report(line, 'Limit the table to 10000 cells, including the header.');
        node.children = [];
        return;
      }
    }
    if (node.type === 'definition' && !definitions.has(node.identifier))
      definitions.set(node.identifier, node);
    if (node.type === 'html') report(line, 'Remove raw HTML. Use Markdown or a code block.');
    if (node.type === 'heading' && node.depth !== 1) {
      if (node.depth > level + 1)
        report(line, 'Use a level ' + String(level + 1) + ' heading here. Do not skip a level.');
      level = node.depth;
      const text = toString(node);
      const id = anchor(text);
      if (!id) report(line, 'Give the heading a name with letters or numbers.');
      headings.push({ id, title: text, level });
      ids.set(node, id);
    } else if (node.type === 'heading' && node !== first)
      report(line, 'Use level 1 only for the page title.');
    if ('children' in node) for (const child of node.children) inspect(child, depth + 1);
  }
  inspect(tree, 0);
  const description =
    meta.description ||
    toString(tree.children.find((node) => node.type === 'paragraph') ?? tree).slice(0, 160);
  const path = file.replace(/\.md$/, '').replace(/(^|\/)index$/, '');
  if (path.split('/').some((part) => part === '.' || part === '..') || path.includes('\\'))
    report(1, 'Use a page name without path separators or dot segments.');
  const url = path ? '/' + path.split('/').map(encodeURIComponent).join('/') + '/' : '/';
  return {
    file,
    source,
    url,
    title,
    titleId,
    description,
    order: meta.order,
    tree,
    definitions,
    ids,
    headings,
    report,
  };
}
export type Page = ReturnType<typeof parsePage>;
