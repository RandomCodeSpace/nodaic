import { readFileSync, globSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { createElement, Fragment, type ComponentType, type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { MermaidPicture } from '@nodaic/graph/mermaid';
import { Note, Table, type Tone } from '@nodaic/ui';
import { toString } from 'mdast-util-to-string';
import { parseSync } from 'oxc-parser';
import type { Nodes, TableRow } from 'mdast';
import { codeBlock } from './code.tsx';
import { graph, type DocsConfig } from './config.ts';
import { links, inside } from './links.ts';
import { checkOutputs } from './output.ts';
import { parsePage, type Page } from './markdown.ts';
import { properties } from './props.ts';

export type LoadExample = (file: string) => Promise<ComponentType>;
const alerts = new Map<string, Tone>([
  ['NOTE', 'info'],
  ['TIP', 'success'],
  ['IMPORTANT', 'info'],
  ['WARNING', 'warning'],
  ['CAUTION', 'danger'],
]);

/** A type import does not count: the page shows nothing of the package. */
function imports(file: string, source: string) {
  const names = new Set<string>();
  for (const item of parseSync(file, source).program.body) {
    if (item.type !== 'ImportDeclaration' || item.importKind === 'type') continue;
    if (
      !item.specifiers.length ||
      item.specifiers.some((spec) => spec.type !== 'ImportSpecifier' || spec.importKind !== 'type')
    )
      names.add(item.source.value);
  }
  return names;
}

/** A comment in the source writes a name of the program between backticks. */
function words(comment: string): ReactNode {
  return comment.split('`').map((part, i) =>
    // oxlint-disable-next-line react/no-array-index-key -- a part of a text has only its place
    i % 2 ? <code key={i}>{part}</code> : part,
  );
}

async function content(
  page: Page,
  target: ReturnType<typeof links>['target'],
  load: LoadExample,
  packages: readonly string[],
) {
  const styles = new Set<string>();
  const islands: string[] = [];
  const blocks = new Map<Nodes, ReactNode>();
  const addresses = new Map<Nodes, string>();
  const notes = new Map<Nodes, { tone: Tone; title: string }>();
  const footnotes = new Map<string, number>();
  const definitions = new Map<string, number>();
  async function prepare(node: Nodes, alone = false): Promise<void> {
    const line = node.position?.start.line ?? 1;
    try {
      if (node.type === 'code') {
        if (node.lang === 'mermaid') styles.add(graph);
        if (node.lang === 'mermaid') {
          const picture = <MermaidPicture text={node.value} />;
          // Rendered here one time, so that a fault has the line of the page.
          renderToString(picture);
          blocks.set(node, picture);
        } else blocks.set(node, await codeBlock(node.value, node.lang ?? ''));
      }
      if (node.type === 'table')
        for (const cell of node.children[0]?.children ?? [])
          if (!toString(cell).trim()) page.report(line, 'Give each column of the table a name.');
      if (node.type === 'blockquote') {
        const first = node.children[0];
        const text = first?.type === 'paragraph' ? first.children[0] : undefined;
        if (text?.type === 'text') {
          const tag = /^\[!([A-Z]+)\](?:\n|$)/.exec(text.value);
          const title = tag?.[1];
          const tone = title && alerts.get(title);
          if (tag && title && tone) {
            notes.set(node, { tone, title: title.charAt(0) + title.slice(1).toLowerCase() });
            text.value = text.value.slice(tag[0].length);
          }
        }
      }
      if (node.type === 'footnoteDefinition') {
        if (definitions.has(node.identifier))
          page.report(line, 'Rename the duplicate footnote ' + node.identifier + '.');
        else definitions.set(node.identifier, line);
      }
      if (node.type === 'footnoteReference' && !footnotes.has(node.identifier))
        footnotes.set(node.identifier, footnotes.size + 1);
      const definition =
        node.type === 'linkReference' || node.type === 'imageReference'
          ? page.definitions.get(node.identifier)
          : undefined;
      const raw = node.type === 'link' || node.type === 'image' ? node.url : definition?.url;
      if (raw !== undefined) {
        const image = node.type === 'image' || node.type === 'imageReference';
        if (image && !node.alt?.trim()) page.report(line, 'Add alt text to the image.');
        const link = target(page, raw, image, alone);
        if (link.example && link.key) {
          const Example = await load(link.example);
          const index = String(islands.length);
          const source = readFileSync(link.example, 'utf8');
          const used = imports(link.example, source);
          for (const name of packages) if (used.has(name)) styles.add(name);
          islands.push(renderToString(<Example />, { identifierPrefix: 'example' + index }));
          blocks.set(
            node,
            <section className="docs-example" aria-label={toString(node)}>
              <div className="docs-stage" data-example={link.key} data-index={index}></div>
              <details>
                <summary>Code</summary>
                {await codeBlock(source, 'tsx')}
              </details>
            </section>,
          );
        } else if (link.props && link.name) {
          const rows = properties(link.props, link.name, link.components);
          blocks.set(
            node,
            <Table
              caption={link.name}
              showCaption
              rows={rows}
              rowKey={(row) => row.name}
              columns={[
                { key: 'name', header: 'Name', cell: (r) => <code>{r.name}</code> },
                { key: 'type', header: 'Type', cell: (r) => <code>{r.type}</code> },
                {
                  key: 'default',
                  header: 'Default',
                  cell: (r) => (r.initial ? <code>{r.initial}</code> : '–'),
                  from: 'm',
                },
                { key: 'comment', header: 'Use', cell: (r) => words(r.comment), from: 's' },
              ]}
            />,
          );
        } else if (link.href) addresses.set(node, link.href);
      }
    } catch (error) {
      page.report(line, error instanceof Error ? error.message : 'Check this Markdown block.');
    }
    if ('children' in node)
      for (const child of node.children)
        await prepare(child, node.type === 'paragraph' && node.children.length === 1);
  }
  await prepare(page.tree);
  for (const [id, line] of definitions)
    if (!footnotes.has(id)) page.report(line, 'Reference the footnote [^' + id + '] or remove it.');

  function render(node: Nodes): ReactNode {
    if (blocks.has(node)) return blocks.get(node);
    const children =
      'children' in node && node.type !== 'table'
        ? node.children.map((child) => (
            <Fragment key={child.position?.start.offset}>{render(child)}</Fragment>
          ))
        : null;
    switch (node.type) {
      case 'root':
        return children;
      case 'text':
        return node.value;
      case 'heading':
        return node.depth === 1
          ? null
          : createElement('h' + String(node.depth), { id: page.ids.get(node) }, children);
      case 'paragraph':
        return node.children[0] && blocks.has(node.children[0]) ? children : <p>{children}</p>;
      case 'strong':
        return <strong>{children}</strong>;
      case 'emphasis':
        return <em>{children}</em>;
      case 'delete':
        return <del>{children}</del>;
      case 'break':
        return <br />;
      case 'thematicBreak':
        return <hr />;
      case 'inlineCode':
        return <code>{node.value}</code>;
      case 'link':
      case 'linkReference':
        return (
          <a href={addresses.get(node)} title={node.type === 'link' ? (node.title ?? undefined) : undefined}>
            {children}
          </a>
        );
      case 'image':
      case 'imageReference':
        return <img src={addresses.get(node)} alt={node.alt ?? ''} loading="lazy" />;
      case 'blockquote':
        return notes.has(node) ? (
          <Note {...notes.get(node)}>{children}</Note>
        ) : (
          <blockquote>{children}</blockquote>
        );
      case 'list':
        return node.ordered ? <ol start={node.start ?? 1}>{children}</ol> : <ul>{children}</ul>;
      case 'listItem':
        return (
          <li>
            {typeof node.checked === 'boolean' ? (
              <input aria-label="Task" type="checkbox" checked={node.checked} disabled />
            ) : null}
            {children}
          </li>
        );
      case 'table': {
        const [head, ...rows] = node.children;
        if (!head) return null;
        return (
          <Table
            caption="Data"
            rows={rows}
            rowKey={(row) => String(row.position?.start.line)}
            columns={head.children.map((cell, i) => ({
              key: String(i),
              header: render(cell),
              numeric: node.align?.[i] === 'right',
              cell: (row: TableRow) => (row.children[i] ? render(row.children[i]) : null),
            }))}
          />
        );
      }
      case 'tableCell':
        return children;
      case 'footnoteReference':
        return (
          <sup>
            <a href={'#docs:note' + String(footnotes.get(node.identifier))}>
              {footnotes.get(node.identifier)}
            </a>
          </sup>
        );
      case 'footnoteDefinition':
        if (!footnotes.has(node.identifier)) return null;
        return (
          <aside id={'docs:note' + String(footnotes.get(node.identifier))}>
            {footnotes.get(node.identifier)}. {children}
          </aside>
        );
      default:
        return null;
    }
  }
  return { body: render(page.tree), islands, styles: [...styles] };
}

export async function compile(root: string, config: DocsConfig, load: LoadExample) {
  const issues: string[] = [];
  const dir = resolve(root, 'docs');
  const pages: Page[] = [];
  for (const file of globSync('**/*.{md,mdx}', { cwd: dir })) {
    const path = resolve(dir, file);
    if (file.endsWith('.mdx')) issues.push(file + ':1: Use a Markdown file. MDX is not supported.');
    else if (!inside(dir, path)) issues.push(file + ':1: Keep the Markdown file inside the docs folder.');
    else {
      const bytes = readFileSync(path);
      if (bytes.length > 256 * 1024)
        issues.push(file + ':1: Limit the Markdown file to 256 KiB. Split it into smaller pages.');
      else pages.push(parsePage(file.split(sep).join('/'), bytes.toString('utf8'), issues));
    }
  }
  pages.sort((a, b) => a.order - b.order || a.file.localeCompare(b.file));
  const { target, images } = links(root, config, pages);
  const results = [];
  const packages = [...new Set([graph, ...Object.keys(config.styles ?? {})])];
  for (const page of pages) results.push({ ...page, ...(await content(page, target, load, packages)) });
  checkOutputs(root, config, pages, images, issues);
  if (!pages.some((page) => page.url === '/')) issues.push('index.md:1: Add a home page in docs/index.md.');
  if (issues.length) throw new Error(issues.join('\n'));
  return { pages: results, images };
}
