'use client';

import {
  AlertIcon,
  CircleAlertIcon,
  CircleCrossIcon,
  FileLink,
  InfoIcon,
  LightbulbIcon,
  Link,
  ProseImage,
  ProseTable,
  type Tone,
} from '@nodaic/ui';
import { safeHref, still, useStarted, type Still } from '@nodaic/ui/internal';
import type { ListItem, Nodes, RootContent, Table } from 'mdast';
import {
  createElement,
  Fragment,
  memo,
  useEffect,
  useState,
  type ComponentType,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import type { MarkdownBlock } from './markdown-cut.ts';
import { wordsIn } from './markdown-seen.ts';
import { holdTree, treeOf } from './markdown-tree.ts';
import type { AlertKind } from './markdown-shape.ts';
import type { TextBlock } from './text-format.ts';
import { MarkdownCode, MarkdownFormula } from './markdown-code.tsx';
import { outside, RuleLink } from './markdown-link.tsx';
import { useRules, type MarkdownLink, type MarkdownRules } from './markdown-rules.tsx';
import { useMarkdownWords, type MarkdownWords } from './markdown-words.tsx';

/** What each element of one block needs. */
interface Pen {
  block: MarkdownBlock;
  /** What ends here or later can still grow. */
  end: number;
  rules: MarkdownRules;
  words: MarkdownWords;
  /** In a link, nothing else is a link. */
  inLink: boolean;
  /** How many marks of each footnote this block has drawn */
  marks: Map<string, number>;
  depth: number;
}

/** More of them in each other would stop the page. */
const mostDepth = 100;

const alerts: Readonly<Record<AlertKind, readonly [Tone, ReactElement]>> = {
  note: ['info', <InfoIcon key="icon" />],
  tip: ['success', <LightbulbIcon key="icon" />],
  important: ['attention', <CircleAlertIcon key="icon" />],
  warning: ['warning', <AlertIcon key="icon" />],
  caution: ['danger', <CircleCrossIcon key="icon" />],
};

const isOpen = (node: Nodes, pen: Pen): boolean => (node.position?.end.offset ?? 0) >= pen.end;

const drawAll = (nodes: readonly Nodes[], pen: Pen): ReactNode[] =>
  pen.depth > mostDepth
    ? nodes.map(wordsIn)
    : nodes.map((node, at) => draw(node, at, { ...pen, depth: pen.depth + 1 }));

const element = (tag: string, key: number, nodes: readonly Nodes[], pen: Pen): ReactElement =>
  createElement(tag, { key }, drawAll(nodes, pen));

const ruleLink = (
  link: MarkdownLink,
  key: number | string,
  words: string,
  children: ReactNode,
): ReactElement => (
  <RuleLink key={key} {...link} words={words}>
    {children}
  </RuleLink>
);

const globals = new WeakMap<RegExp, RegExp>();

function globalOf(find: RegExp): RegExp {
  const known = globals.get(find) ?? new RegExp(find.source, `${find.flags.replaceAll(/[gy]/g, '')}g`);
  globals.set(find, known);
  return known;
}

/** Finds the names of the application in a text. */
function drawText(text: string, isLast: boolean, pen: Pen): ReactNode {
  const all = pen.inLink ? [] : (pen.rules.words ?? []);
  let parts: (string | ReactElement)[] = [text];
  for (const { find, link } of all)
    parts = parts.flatMap((part, place) => {
      if (typeof part !== 'string') return [part];
      const found: typeof parts = [];
      let from = 0;
      for (const match of part.matchAll(globalOf(find))) {
        const [words] = match;
        const end = match.index + words.length;
        // At the end of a text that grows, a `!7` can still become a `!72`.
        const data = words && !(isLast && end === part.length) ? link(match) : undefined;
        if (!data) continue;
        found.push(
          part.slice(from, match.index),
          ruleLink(data, `${String(place)} ${String(match.index)}`, words, words),
        );
        from = end;
      }
      return from === 0 ? [part] : [...found, part.slice(from)];
    });
  if (pen.rules.lineBreaks !== true) return parts.length === 1 ? parts[0] : parts;
  return parts.flatMap((part, place) =>
    typeof part === 'string'
      ? part
          .split('\n')
          .flatMap((line, at) =>
            at === 0 ? [line] : [<br key={`${String(place)} br ${String(at)}`} />, line],
          )
      : [part],
  );
}

function drawLink(
  address: string,
  title: string | null | undefined,
  node: Nodes,
  key: number,
  pen: Pen,
): ReactNode {
  const children = 'children' in node ? node.children : [];
  if (pen.inLink) return <Fragment key={key}>{drawAll(children, pen)}</Fragment>;
  const words = wordsIn(node);
  const data = isOpen(node, pen) ? undefined : pen.rules.link?.(address, words);
  const content = drawAll(children, { ...pen, inLink: true });
  if (data) return ruleLink(data, key, words, content);
  const href = safeHref(address);
  if (href === undefined) return <Fragment key={key}>{content}</Fragment>;
  return (
    <a key={key} href={href} title={title ?? undefined} {...outside(href)}>
      {content}
    </a>
  );
}

/** A picture loads only from an address that the application gives. */
function drawImage(
  address: string,
  title: string | null | undefined,
  alt: string,
  key: number,
  pen: Pen,
): ReactNode {
  const src = pen.rules.image?.(address);
  if (src !== undefined)
    // A picture in a link cannot be a button.
    return pen.inLink ? (
      <img key={key} src={src} alt={alt} title={title ?? undefined} />
    ) : (
      <ProseImage key={key} src={src} alt={alt} title={title ?? undefined} />
    );
  const href = pen.inLink ? undefined : safeHref(address);
  const words = alt || address;
  if (href === undefined) return words;
  return (
    <a key={key} href={href} title={title ?? undefined} {...outside(href)}>
      {words}
    </a>
  );
}

/** The start of the address of each footnote and of each mark */
export const noteStart = '#md-note-';
const noteId = (scope: string, number: number): string => `${noteStart.slice(1)}${scope}-${String(number)}`;
const markId = (scope: string, number: number, mark: number): string =>
  `${noteId(scope, number)}-${String(mark)}`;

/** The address of the page stays, because some applications use it for their own pages. */
export function goTo(event: MouseEvent): void {
  const { target: pressed } = event;
  const link = pressed instanceof Element ? pressed.closest('a') : null;
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const target = document.getElementById(link.hash.slice(1));
  if (!target) return;
  event.preventDefault();
  target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  target.focus({ preventScroll: true });
}

function drawMark(id: string, label: string, key: number, pen: Pen): ReactNode {
  const mark = pen.block.marks?.get(id);
  if (!mark) return `[^${label}]`;
  const place = (pen.marks.get(id) ?? mark.before) + 1;
  pen.marks.set(id, place);
  if (pen.inLink) return <sup key={key}>{mark.number}</sup>;
  const { scope = '' } = pen.block;
  return (
    <sup key={key}>
      <a
        id={markId(scope, mark.number, place)}
        href={`#${noteId(scope, mark.number)}`}
        aria-label={pen.words.footnote(mark.number)}
        onClick={goTo}
      >
        {mark.number}
      </a>
    </sup>
  );
}

/** With an empty line between two items, their texts are paragraphs. */
function drawItem(item: ListItem, isLoose: boolean, key: number, pen: Pen): ReactElement {
  const box =
    typeof item.checked === 'boolean' ? (
      <input
        key="box"
        type="checkbox"
        className="nd-box nd"
        checked={item.checked}
        disabled
        aria-label={item.checked ? pen.words.taskDone : pen.words.taskOpen}
      />
    ) : null;
  const [first, ...rest] = item.children;
  const text =
    first?.type === 'paragraph' ? (
      isLoose ? (
        <p key="text">
          {box}
          {box ? ' ' : null}
          {drawAll(first.children, pen)}
        </p>
      ) : (
        <Fragment key="text">
          {box}
          {box ? ' ' : null}
          {drawAll(first.children, pen)}
        </Fragment>
      )
    ) : (
      box
    );
  const others = first?.type === 'paragraph' ? rest : item.children;
  return (
    <li key={key} data-nd-task={box ? '' : undefined}>
      {text}
      {others.map((node, at) =>
        node.type === 'paragraph' && !isLoose ? (
          // oxlint-disable-next-line react/no-array-index-key -- a part is identified by its place
          <Fragment key={at}>{drawAll(node.children, pen)}</Fragment>
        ) : (
          draw(node, at, pen)
        ),
      )}
    </li>
  );
}

const ends = { left: 'start', right: 'end', center: 'center' } as const;

function drawTable({ children: [head, ...rows], align }: Table, key: number, pen: Pen): ReactElement {
  const columns = align && align.length > 0 ? align : (head?.children.map(() => null) ?? []);
  const row = (cells: typeof head, tag: 'th' | 'td', place: number): ReactElement => (
    <tr key={place}>
      {columns.map((side, at) =>
        createElement(
          tag,
          // oxlint-disable-next-line react/no-array-index-key -- a cell is identified by its column
          { key: at, 'data-align': side ? ends[side] : undefined },
          drawAll(cells?.children[at]?.children ?? [], pen),
        ),
      )}
    </tr>
  );
  return (
    <ProseTable key={key} boxed>
      <thead>{row(head, 'th', 0)}</thead>
      {rows.length > 0 ? <tbody>{rows.map((cells, at) => row(cells, 'td', at))}</tbody> : null}
    </ProseTable>
  );
}

function drawCode(
  text: string,
  lang: string | null | undefined,
  node: Nodes,
  key: number,
  pen: Pen,
): ReactElement {
  const language = /^[^\s{]+/.exec(lang ?? '')?.[0] ?? '';
  const { blocks } = pen.rules;
  const Own = blocks && Object.hasOwn(blocks, language) ? blocks[language] : undefined;
  const Block = Own ?? MarkdownCode;
  return <Block key={key} text={text} language={language} growing={pen.block.growing && isOpen(node, pen)} />;
}

function draw(node: Nodes, key: number, pen: Pen): ReactNode {
  switch (node.type) {
    case 'text':
      return drawText(node.value, isOpen(node, pen), pen);
    case 'paragraph':
      return element('p', key, node.children, pen);
    case 'heading':
      return element(`h${String(node.depth)}`, key, node.children, pen);
    case 'strong':
      return element('strong', key, node.children, pen);
    case 'emphasis':
      return element('em', key, node.children, pen);
    case 'delete':
      return element('del', key, node.children, pen);
    case 'blockquote':
      return element('blockquote', key, node.children, pen);
    case 'alert': {
      const [tone, icon] = alerts[node.kind];
      const [first, ...others] = node.children;
      // The word stands in the first line of the text.
      const text = first?.type === 'paragraph' ? first.children : undefined;
      return (
        <blockquote key={key} data-nd-alert="" data-tone={tone}>
          <p>
            {icon}
            <strong>{pen.words.alerts[node.kind]}</strong>
            {text ? ' ' : null}
            {text ? drawAll(text, pen) : null}
          </p>
          {drawAll(text ? others : node.children, pen)}
        </blockquote>
      );
    }
    case 'inlineCode': {
      const data = pen.inLink || isOpen(node, pen) ? undefined : pen.rules.code?.(node.value);
      const code = <code key={key}>{node.value}</code>;
      return data ? ruleLink(data, key, node.value, code) : code;
    }
    case 'code':
      return drawCode(node.value, node.lang, node, key, pen);
    case 'math':
      return (
        <MarkdownFormula
          key={key}
          text={node.value}
          display
          block
          growing={pen.block.growing && isOpen(node, pen)}
        />
      );
    case 'inlineMath':
      return <MarkdownFormula key={key} text={node.value} display={node.display} />;
    case 'break':
      return <br key={key} />;
    case 'thematicBreak':
      return <hr key={key} />;
    case 'link':
      return drawLink(node.url, node.title, node, key, pen);
    case 'image':
      return drawImage(node.url, node.title, node.alt ?? '', key, pen);
    case 'linkReference': {
      const link = pen.block.links?.get(node.identifier);
      return link ? drawLink(link.url, link.title, node, key, pen) : wordsIn(node);
    }
    case 'imageReference': {
      const link = pen.block.links?.get(node.identifier);
      return link ? drawImage(link.url, link.title, node.alt ?? '', key, pen) : (node.alt ?? '');
    }
    case 'footnoteReference':
      return drawMark(node.identifier, node.label ?? node.identifier, key, pen);
    case 'list': {
      const isLoose = node.spread === true || node.children.some(({ spread }) => spread === true);
      return createElement(
        node.ordered ? 'ol' : 'ul',
        { key, start: node.ordered && node.start !== 1 ? (node.start ?? undefined) : undefined },
        node.children.map((item, at) => drawItem(item, isLoose, at, pen)),
      );
    }
    case 'table':
      return drawTable(node, key, pen);
    default:
      // The addresses and the footnotes. All other kinds have a parent above.
      return null;
  }
}

export type PenBase = Pick<Pen, 'rules' | 'words'>;

const penOf = (block: MarkdownBlock, base: PenBase): Pen => ({
  ...base,
  block,
  end: block.growing ? treeOf(block).end : Infinity,
  inLink: false,
  marks: new Map(),
  depth: 0,
});

const isShown = (node: RootContent): boolean =>
  node.type !== 'definition' && node.type !== 'footnoteDefinition';

/** The footnotes of a text. Each one has links to its marks. */
function drawNotes({ notes = [], scope = '' }: MarkdownBlock, base: PenBase): ReactElement {
  return (
    <section aria-label={base.words.footnotes} data-nd-notes="">
      <ol>
        {notes.map(({ id, number, marks, block }) => {
          const note = treeOf(block).root.children.find(
            (node) => node.type === 'footnoteDefinition' && node.identifier === id,
          );
          const nodes = note?.type === 'footnoteDefinition' ? note.children : [];
          const last = nodes.at(-1);
          const pen = penOf(block, base);
          const back = Array.from({ length: marks }, (_, at) => (
            <Fragment key={at}>
              {' '}
              <a
                href={`#${markId(scope, number, at + 1)}`}
                aria-label={base.words.backToText(number, at + 1)}
                onClick={goTo}
              >
                ↩{at > 0 ? <sup>{at + 1}</sup> : null}
              </a>
            </Fragment>
          ));
          return (
            <li key={id} id={noteId(scope, number)} tabIndex={-1}>
              {drawAll(last?.type === 'paragraph' ? nodes.slice(0, -1) : nodes, pen)}
              {last?.type === 'paragraph' ? (
                <p>
                  {drawAll(last.children, pen)}
                  {back}
                </p>
              ) : (
                back
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function drawBlock(block: MarkdownBlock, base: PenBase): ReactElement {
  if (block.kind === 'notes') return drawNotes(block, base);
  const nodes = treeOf(block).root.children.filter(isShown);
  const [only, more] = drawAll(nodes, penOf(block, base));
  // The list around it counts on one element.
  return typeof only === 'object' && only !== null && 'type' in only && more === undefined ? (
    only
  ) : (
    <div>{drawAll(nodes, penOf(block, base))}</div>
  );
}

/** What a block can have that is no element. None of them has hooks. */
const pure: ReadonlySet<unknown> = new Set([FileLink, Link, RuleLink]);

/** A block that is complete: React knows only its first element. */
interface StillBlock extends Still {
  tag: string;
  attributes: object;
}
/** Without `made`, React must draw all of it. */
const stills = new WeakMap<MarkdownBlock, PenBase & { made: StillBlock | undefined }>();

function makeStill(block: MarkdownBlock, base: PenBase): StillBlock | undefined {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- each element of a block has these properties
  const { type: tag, props } = drawBlock(block, base) as ReactElement<{ children?: ReactNode }>;
  const { children, ...attributes } = props;
  if (typeof tag !== 'string' || children === undefined) return undefined;
  const content = still(children, pure);
  return content && { ...content, tag, attributes };
}

/** The same elements as from React. They stay with the text, so the next drawing needs no parser. */
export function stillOf(block: MarkdownBlock, base: PenBase): StillBlock | undefined {
  const known = stills.get(block);
  if (known && known.rules === base.rules && known.words === base.words) return known.made;
  const made = makeStill(block, base);
  stills.set(block, { ...base, made });
  // Nothing needs the tree any more.
  if (made) holdTree(block)();
  return made;
}

function Live({ block, rules, words }: PenBase & { block: MarkdownBlock }): ReactElement {
  useEffect(() => holdTree(block), [block]);
  return drawBlock(block, { rules, words });
}

/** Makes the component that draws one block. It draws again only for a new block or for new rules. */
export function blockWith(own?: MarkdownRules): ComponentType<{ block: TextBlock }> {
  return memo(function MarkdownBlock({ block: given }: { block: TextBlock }): ReactElement {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it is always a block of the own `cut`
    const block = given as MarkdownBlock;
    const rules = useRules(own);
    const words = useMarkdownWords();
    const isStarted = useStarted();
    // HTML of a server, and a block that grew, stay as they are until they leave the page. So a selected text stays too.
    const [isLive] = useState(block.growing || !isStarted);
    const made = isLive ? undefined : stillOf(block, { rules, words });
    if (!made) return <Live block={block} rules={rules} words={words} />;
    return createElement(made.tag, { ...made.attributes, ref: made.fill, onClick: made.onClick });
  });
}
