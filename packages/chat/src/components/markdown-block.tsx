'use client';

import {
  AlertIcon,
  CircleAlertIcon,
  CircleCrossIcon,
  FileLink,
  InfoIcon,
  LightbulbIcon,
  Link,
  type Tone,
} from '@nodaic/ui';
import { safeHref, sameValue, still, useStarted, type Still } from '@nodaic/ui/internal';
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
import { LateLink, outside, RuleLink } from './markdown-link.tsx';
import {
  useRules,
  type LinkSource,
  type MarkdownCell,
  type MarkdownLink,
  type MarkdownPlace,
  type MarkdownRules,
  type MarkdownTarget,
} from './markdown-rules.tsx';
import { MarkdownTable } from './markdown-table.tsx';
import { MarkdownPicture } from './markdown-picture.tsx';
import { useMarkdownWords, type MarkdownWords } from './markdown-words.tsx';

/** What each element of one block needs. */
interface Pen {
  block: MarkdownBlock;
  /** What ends here or later can still grow. */
  end: number;
  rules: MarkdownRules;
  words: MarkdownWords;
  place: MarkdownPlace;
  /** Takes what the sources say, for a drawing that React does not know. Without it, each one is a part of React. */
  answers?: Answer[] | undefined;
  /** In a link, nothing else is a link. */
  inLink: boolean;
  /** How many marks of each footnote this block has drawn */
  marks: Map<string, number>;
  depth: number;
}

/** What a source said for the drawing of a block. */
interface Answer {
  source: LinkSource;
  link: MarkdownLink | null | undefined;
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

/** The words with the target that a rule gives, or as they are. `children` are the words in the link. */
function targetOf(
  target: MarkdownTarget,
  key: number | string,
  words: string,
  plain: ReactElement | string,
  { answers }: Pen,
  children: ReactNode = plain,
): ReactElement | string {
  if (!target) return plain;
  let link: MarkdownLink | null | undefined;
  if ('read' in target) {
    link = answers && target.read();
    answers?.push({ source: target, link });
    if (link === undefined)
      return (
        <LateLink key={key} source={target} words={words} plain={plain}>
          {children}
        </LateLink>
      );
  } else link = target;
  return link ? (
    <RuleLink key={key} link={link} words={words}>
      {children}
    </RuleLink>
  ) : (
    plain
  );
}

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
        const target = words && !(isLast && end === part.length) ? link(match, pen.place) : undefined;
        if (!target) continue;
        found.push(
          part.slice(from, match.index),
          targetOf(target, `${String(place)} ${String(match.index)}`, words, words, pen),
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
  const target = isOpen(node, pen) ? undefined : pen.rules.link?.(address, words, pen.place);
  const content = drawAll(children, { ...pen, inLink: true });
  const href = safeHref(address);
  const plain =
    href === undefined ? (
      <Fragment key={key}>{content}</Fragment>
    ) : (
      <a key={key} href={href} title={title ?? undefined} {...outside(href)}>
        {content}
      </a>
    );
  return targetOf(target, key, words, plain, pen, content);
}

/** A picture loads only from an address that the application gives. */
function drawImage(
  address: string,
  title: string | null | undefined,
  alt: string,
  key: number,
  pen: Pen,
): ReactNode {
  const given = pen.rules.image?.(address, alt, pen.place);
  const picture = typeof given === 'string' ? { src: given } : given;
  // A picture in a link cannot be a button.
  if (picture && pen.inLink)
    return picture.asks ? (
      alt || address
    ) : (
      <img key={key} src={picture.src} alt={alt} title={title ?? undefined} />
    );
  if (picture)
    return (
      <MarkdownPicture key={key} picture={picture} address={address} alt={alt} title={title ?? undefined} />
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

function drawTable(node: Table, key: number, pen: Pen): ReactElement {
  const {
    children: [head, ...rows],
    align,
  } = node;
  const columns = align && align.length > 0 ? align : (head?.children.map(() => null) ?? []);
  const cellsOf = (row: typeof head): MarkdownCell[] =>
    columns.map((_, at) => {
      const cell = row?.children[at];
      const nodes = cell ? drawAll(cell.children, pen) : [];
      const [only = '', more] = nodes;
      // React needs no list for one text.
      const isText = typeof only === 'string' && more === undefined;
      return { text: cell ? wordsIn(cell).trim() : '', node: isText ? only : nodes };
    });
  const Block = pen.rules.table ?? MarkdownTable;
  return (
    <Block
      key={key}
      head={cellsOf(head)}
      rows={rows.map(cellsOf)}
      align={columns.map((side) => (side ? ends[side] : undefined))}
      // Its last row is always complete, and the next one can still come.
      growing={pen.block.growing}
    />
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
    case 'strong': {
      const asks = pen.rules.bold !== undefined && !pen.inLink && !isOpen(node, pen);
      const words = asks ? wordsIn(node) : '';
      const target = asks ? pen.rules.bold?.(words, pen.place) : undefined;
      const plain = element('strong', key, node.children, pen);
      if (!target) return plain;
      const inside = (
        <strong className="nd-markdown-strong nd">{drawAll(node.children, { ...pen, inLink: true })}</strong>
      );
      return targetOf(target, key, words, plain, pen, inside);
    }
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
      const target = pen.inLink || isOpen(node, pen) ? undefined : pen.rules.code?.(node.value, pen.place);
      // In a part of Nodaic, a plain `code` is not an element of the text any more, so it needs its class.
      const inside = target && <code className="nd-code nd">{node.value}</code>;
      return targetOf(target, key, node.value, <code key={key}>{node.value}</code>, pen, inside);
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

export type PenBase = Pick<Pen, 'rules' | 'words' | 'place' | 'answers'>;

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
  /** What its words open, from sources that can say something new later */
  answers: readonly Answer[];
}
/** Without `made`, React must draw all of it. */
const stills = new WeakMap<
  MarkdownBlock,
  PenBase & { answers: readonly Answer[]; made: StillBlock | undefined }
>();

function makeStill(block: MarkdownBlock, base: PenBase, answers: Answer[]): StillBlock | undefined {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- each element of a block has these properties
  const { type: tag, props } = drawBlock(block, { ...base, answers }) as ReactElement<{
    children?: ReactNode;
  }>;
  const { children, ...attributes } = props;
  if (typeof tag !== 'string' || children === undefined) return undefined;
  const content = still(children, pure);
  return content && { ...content, tag, attributes, answers };
}

const isSame = (one: PenBase, two: PenBase): boolean =>
  one.rules === two.rules && one.words === two.words && one.place.entry === two.place.entry;
const isStillTrue = ({ source, link }: Answer): boolean => sameValue(source.read(), link);

/** The same elements as from React. They stay with the text, so the next drawing needs no parser. */
export function stillOf(block: MarkdownBlock, base: PenBase): StillBlock | undefined {
  const known = stills.get(block);
  if (known && isSame(known, base) && known.answers.every(isStillTrue)) return known.made;
  const answers: Answer[] = [];
  const made = makeStill(block, base, answers);
  stills.set(block, { ...base, answers, made });
  // Nothing needs the tree any more.
  if (made) holdTree(block)();
  return made;
}

function Live({ block, ...base }: PenBase & { block: MarkdownBlock }): ReactElement {
  useEffect(() => holdTree(block), [block]);
  return drawBlock(block, base);
}

interface BlockProps {
  block: TextBlock;
  about?: unknown;
}

/** Makes the component that draws one block. It draws again only for a new block, a new entry or new rules. */
export function blockWith(own?: MarkdownRules): ComponentType<BlockProps> {
  return memo(function MarkdownBlock({ block: given, about }: BlockProps): ReactElement {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it is always a block of the own `cut`
    const block = given as MarkdownBlock;
    const rules = useRules(own);
    const words = useMarkdownWords();
    const isStarted = useStarted();
    // HTML of a server, and a block that grew, stay as they are until they leave the page. So a selected text stays too.
    const [isLive, setLive] = useState(block.growing || !isStarted);
    const base = { rules, words, place: { entry: about } };
    const made = isLive ? undefined : stillOf(block, base);
    const answers = made?.answers;
    useEffect(() => {
      if (!answers || answers.length === 0) return undefined;
      // From the first change on, React draws the block, and then only the words that change.
      const change = (): void => setLive(true);
      const stops = answers.map(({ source }) => source.watch(change));
      if (!answers.every(isStillTrue)) change();
      return () => {
        for (const stop of stops) stop();
      };
    }, [answers]);
    if (!made) return <Live block={block} {...base} />;
    return createElement(made.tag, { ...made.attributes, ref: made.fill, onClick: made.onClick });
  });
}
