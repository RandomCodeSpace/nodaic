'use client';

import {
  AlertIcon,
  BanIcon,
  CheckIcon,
  CircleAlertIcon,
  CircleCrossIcon,
  CircleQuestionIcon,
  CloseIcon,
  FileLink,
  flash,
  InfoIcon,
  LightbulbIcon,
  Link,
  SkipIcon,
  type Tone,
} from '@nodaic/ui';
import {
  ChangedBar,
  countText,
  safeHref,
  sameValue,
  softBreak,
  still,
  useStarted,
  useWords,
  type Still,
} from '@nodaic/ui/internal';
import type {
  Image,
  ImageReference,
  List,
  ListItem,
  Nodes,
  Paragraph,
  PhrasingContent,
  RootContent,
  Strong,
  Table,
  Text,
} from 'mdast';
import {
  cloneElement,
  createElement,
  Fragment,
  isValidElement,
  memo,
  useEffect,
  useState,
  type ComponentType,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { textAfter, wordsAfter, wordsBefore } from './markdown-around.ts';
import type { MarkdownBlock } from './markdown-cut.ts';
import {
  changeIn,
  countsOf,
  differenceOf,
  failures,
  fileLines,
  formOf,
  hasForm,
  logIn,
  isPair,
  isReport,
  lineCounts,
  linesIn,
  numberOf,
  stateTones,
  withoutSign,
  type FileLines,
  type Lead,
  type ListForm,
  type State,
} from './markdown-forms.ts';
import { partStart } from './markdown-parts.ts';
import { headTone, roomOf } from './markdown-runs.ts';
import { watchSame } from './markdown-same.ts';
import { wordsIn } from './markdown-seen.ts';
import { holdTree, treeOf, withoutFormulas } from './markdown-tree.ts';
import { languageOf, mathLanguage, type AlertKind } from './markdown-shape.ts';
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
  /** The language of the numbers */
  locale: string;
  /** The entry that the text belongs to */
  entry: unknown;
  /** The paragraph, the title or the cell around the words */
  line: readonly Nodes[];
  /** Takes what the sources say, for a drawing that React does not know. Without it, each one is a part of React. */
  answers?: Answer[] | undefined;
  /** In a link, nothing else is a link. */
  inLink: boolean;
  /** How many marks of each footnote this block has drawn */
  marks: Map<string, number>;
  depth: number;
  /** It is one line in a part of Nodaic. There, an element of the text needs a class for its look. */
  isLine?: boolean;
  /** In a cell of a table, a word stays in one piece, but a long path can break after each "/". */
  inCell?: boolean;
  /** The sentence is the report of a run. */
  isReport?: boolean;
  /** Only for the bold name of a form, which hides its sign. It is empty if no colon and no dash stand after the name. */
  colon?: string;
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
  important: ['info', <CircleAlertIcon key="icon" />],
  warning: ['warning', <AlertIcon key="icon" />],
  caution: ['danger', <CircleCrossIcon key="icon" />],
  question: ['info', <CircleQuestionIcon key="icon" />],
  blocker: ['attention', <BanIcon key="icon" />],
};

const isOpen = (node: Nodes, pen: Pen): boolean => (node.position?.end.offset ?? 0) >= pen.end;

const drawAll = (nodes: readonly Nodes[], pen: Pen): ReactNode[] =>
  pen.depth > mostDepth
    ? nodes.map(wordsIn)
    : nodes.map((node, at) => draw(node, at, { ...pen, depth: pen.depth + 1 }));

/** The pen for the words of a paragraph, of a title or of a cell */
const inLine = (line: readonly Nodes[], pen: Pen): Pen => ({ ...pen, line });

/** Where some words stand, for a rule. `at`: where they start in their part, and `length`: how many letters they have. */
const placeOf = ({ entry, line }: Pen, node: Nodes, at: number, length: number): MarkdownPlace => ({
  entry,
  get before() {
    return wordsBefore(line, node, at);
  },
  get after() {
    return wordsAfter(line, node, at + length);
  },
});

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

/** A piece of a text that is still only words, and where it starts in the text */
interface Piece {
  readonly words: string;
  readonly at: number;
}
type Parts = readonly (Piece | ReactElement)[];

/** Draws each place that an expression finds in the texts. Without a result, the place stays a text. */
function drawPlaces(
  parts: Parts,
  find: RegExp,
  make: (match: RegExpExecArray, piece: Piece) => readonly (string | ReactElement)[] | undefined,
): Parts {
  return parts.flatMap((part) => {
    if (!('words' in part)) return [part];
    const { words, at } = part;
    const found: (Piece | ReactElement)[] = [];
    let from = 0;
    for (const match of words.matchAll(find)) {
      const drawn = make(match, part);
      if (!drawn) continue;
      found.push({ words: words.slice(from, match.index), at: at + from });
      // What is drawn is never looked at again, so its place does not count.
      found.push(
        ...drawn.map((one) => (typeof one === 'string' ? { words: one, at: at + match.index } : one)),
      );
      from = match.index + match[0].length;
    }
    return from === 0 ? [part] : [...found, { words: words.slice(from), at: at + from }];
  });
}

/** "+1204" as "+1,204". The separators are no words, so a copy and a search have the number of the text. */
function drawCount(text = '', { locale }: Pen): ReactNode {
  const digits = text.slice(1);
  if (digits.length < 4) return text;
  const parts = countText(Number(digits), locale).split(/(\D+)/);
  // Some languages have other digits, and a number can start with a zero.
  if (parts.filter((part) => /^\d/.test(part)).join('') !== digits) return text;
  return [
    text.slice(0, 1),
    ...parts.map((part, at) =>
      /^\d/.test(part) ? (
        part
      ) : (
        // oxlint-disable-next-line react/no-array-index-key -- a separator is identified by its place
        <span key={at} className="nd-markdown-separator nd" data-text={part} />
      ),
    ),
  ];
}

/** A shorter word has room in a cell, also on a phone. */
const longWord = /\S{24,}/g;
const pathEnd = /[/\\](?=[^/\\])/g;

/**
 * The words with a place for a new line after each "/" of a long path. A copy and a search do not see it. `start`: where the
 * words start in their part.
 */
function atSlashes(text: string, start = 0): ReactNode[] {
  if (!/[/\\]/.test(text)) return [text];
  const found: ReactNode[] = [];
  let from = 0;
  for (const { 0: word, index } of text.matchAll(longWord))
    for (const { index: at } of word.matchAll(pathEnd)) {
      const end = index + at + 1;
      found.push(
        text.slice(from, end),
        <Fragment key={`break ${String(start + end)}`}>{softBreak()}</Fragment>,
      );
      from = end;
    }
  return [...found, text.slice(from)];
}

/** Finds the names of the application and the forms in a text. */
function drawText(node: Text, pen: Pen): ReactNode {
  const { rules, inLink } = pen;
  const { value } = node;
  const isLast = isOpen(node, pen);
  let parts: Parts = [{ words: value, at: 0 }];
  let count = 0;
  // Each one gets a key of its own. The same text always has the same ones.
  const key = (): string => String((count += 1));
  if (!inLink)
    for (const { find, link } of rules.words ?? [])
      parts = drawPlaces(parts, globalOf(find), (match, piece) => {
        const [words] = match;
        // At the end of a text that grows, a `!7` can still become a `!72`.
        if (!words || (isLast && match.index + words.length === piece.words.length)) return undefined;
        const target = link(match, placeOf(pen, node, piece.at + match.index, words.length));
        return target && [targetOf(target, key(), words, words, pen)];
      });
  if (value.includes('(+') && hasForm(rules.forms, 'lines'))
    parts = drawPlaces(parts, lineCounts, ([, added, space = '', removed]) => [
      '(',
      <span key={key()} className="nd-markdown-number nd-diff-plus nd">
        {drawCount(added, pen)}
      </span>,
      space,
      <span key={key()} className="nd-markdown-number nd-diff-minus nd">
        {drawCount(removed, pen)}
      </span>,
      ')',
    ]);
  if (pen.isReport)
    parts = drawPlaces(parts, failures, ([words]) => [
      <span key={key()} className="nd-markdown-failed nd">
        {words}
      </span>,
    ]);
  const drawn = parts.flatMap((part): ReactNode[] => {
    if (!('words' in part)) return [part];
    // A cell is one line of the text.
    if (pen.inCell === true) return atSlashes(part.words, part.at);
    if (rules.lineBreaks !== true) return [part.words];
    return part.words.split('\n').flatMap((line, at) => (at === 0 ? [line] : [<br key={key()} />, line]));
  });
  return drawn.length === 1 ? drawn[0] : drawn;
}

function plainLink(
  href: string,
  title: string | null | undefined,
  content: ReactNode,
  key: number,
  { isLine }: Pen,
): ReactElement {
  const all = { href, title: title ?? undefined, ...outside(href) };
  return isLine === true ? (
    <Link key={key} {...all}>
      {content}
    </Link>
  ) : (
    <a key={key} {...all}>
      {content}
    </a>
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
  const target = isOpen(node, pen)
    ? undefined
    : pen.rules.link?.(address, words, placeOf(pen, node, 0, words.length));
  const content = drawAll(children, { ...pen, inLink: true });
  // A source knows the address better than the text, so without its answer only the words are there.
  const href = target && 'read' in target ? undefined : safeHref(address);
  const plain =
    href === undefined ? <Fragment key={key}>{content}</Fragment> : plainLink(href, title, content, key, pen);
  return targetOf(target, key, words, plain, pen, content);
}

/** A picture loads only from an address that the application gives. */
function drawImage(
  address: string,
  title: string | null | undefined,
  node: Image | ImageReference,
  key: number,
  pen: Pen,
): ReactNode {
  const alt = node.alt ?? '';
  const words = alt || address;
  const ask = () => pen.rules.image?.(address, alt, placeOf(pen, node, 0, alt.length));
  const given = ask();
  // In a link, nothing else is a link.
  if (typeof given === 'object' && ('kind' in given || 'read' in given))
    return pen.inLink ? words : targetOf(given, key, words, words, pen);
  // A picture is higher than a line.
  const picture = pen.isLine === true ? undefined : typeof given === 'string' ? { src: given } : given;
  // A picture in a link cannot be a button.
  if (picture && pen.inLink)
    return picture.asks || picture.src === undefined ? (
      words
    ) : (
      <img key={key} src={picture.src} alt={alt} title={title ?? undefined} />
    );
  if (picture)
    return (
      <MarkdownPicture
        key={key}
        picture={picture}
        again={ask}
        address={address}
        alt={alt}
        title={title ?? undefined}
      />
    );
  const href = pen.inLink ? undefined : safeHref(address);
  if (href === undefined) return words;
  return plainLink(href, title, words, key, pen);
}

/** The start of the address of each footnote and of each mark */
export const noteStart = '#md-note-';
const noteId = (scope: string, number: number): string => `${noteStart.slice(1)}${scope}-${String(number)}`;
const markId = (scope: string, number: number, mark: number): string =>
  `${noteId(scope, number)}-${String(mark)}`;

/** A link to a footnote or to a title of the same text */
export const isOwnLink = ({ hash }: HTMLAnchorElement): boolean =>
  hash.startsWith(noteStart) || hash.startsWith(`#${partStart}`);

/** This block has the title or the footnotes of a link. */
export function hasPlace(given: TextBlock, id: string): boolean {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it is always a block of the own `cut`
  const { part, kind } = given as MarkdownBlock;
  return part === id || (kind === 'notes' && id.startsWith(noteStart.slice(1)));
}

/** The address of the page stays, because some applications use it for their own pages. */
export function goTo(event: MouseEvent): void {
  const { target: pressed } = event;
  const link = pressed instanceof Element ? pressed.closest('a') : null;
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const target = document.getElementById(link.hash.slice(1));
  if (!target) return;
  event.preventDefault();
  const isPart = target.id.startsWith(partStart);
  target.scrollIntoView({ block: isPart ? 'start' : 'nearest', behavior: 'instant' });
  target.focus({ preventScroll: true });
  if (isPart) flash(target);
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

/** The icon in the place of a sign. The sign itself stays in the text for a copy and a screen reader. */
const signIcons: Readonly<Partial<Record<State, string>>> = {
  failed: CloseIcon.glyph,
  warning: AlertIcon.glyph,
  skipped: SkipIcon.glyph,
  passed: CheckIcon.glyph,
};

/** A sign that the place of a name says too. It stays for a copy, a search and a screen reader. */
const drawSign = (sign: string): ReactNode =>
  sign === '' ? null : (
    <span key="sign" className="nd-markdown-gone nd">
      {sign}
    </span>
  );

/** Bold words without the colon at their end. `after` is a colon or a dash that stands after them. */
function drawNamed(nodes: readonly Nodes[], after: string, pen: Pen): ReactNode[] {
  const last = nodes.at(-1);
  const colon =
    last?.type === 'text' && last.value.endsWith(':')
      ? last.value.slice(last.value.slice(0, -1).trimEnd().length)
      : '';
  const words =
    last?.type === 'text' && colon !== ''
      ? [...nodes.slice(0, -1), { ...last, value: last.value.slice(0, -colon.length) }]
      : nodes;
  return [...drawAll(words, pen), drawSign(colon + after)];
}

/** The first words of a point of `marks`, with the color of their state. A text that grows gets it at its end. */
function drawLead(nodes: readonly Nodes[], { state, isSign, letters, shows }: Lead, pen: Pen): ReactNode[] {
  const [first, ...others] = nodes;
  const looks =
    pen.block.growing || !state
      ? { 'data-text': shows }
      : { 'data-tone': stateTones[state], ...(isSign && { 'data-icon': signIcons[state] }) };
  const name = isSign ? 'nd-markdown-sign nd' : state ? 'nd-markdown-state nd' : 'nd-markdown-letter nd';
  const own = first?.type === 'strong' ? first.children : nodes;
  const [text] = own;
  if (text?.type !== 'text') return drawAll(nodes, pen);
  const all = text.value.slice(0, letters);
  const rest = text.value.slice(letters);
  const [colon, after] =
    state && !isSign && first?.type === 'strong' && rest === '' && own.length === 1
      ? withoutSign(others)
      : (['', others] as const);
  const sign = state && !isSign ? (/\s?[:—–]$/.exec(all)?.[0] ?? '') : '';
  const lead = [all.slice(0, all.length - sign.length), drawSign(sign + colon)];
  const mark = (
    <span key="lead" className={name} {...looks}>
      {lead}
    </span>
  );
  if (first?.type !== 'strong') return [mark, ...drawAll([textAfter(text, letters), ...others], pen)];
  // A letter alone in bold is only the mark. A number and a letter before a title stay in its bold words.
  if (!state && rest !== '')
    return [
      <strong key="bold">
        {mark}
        {drawAll([textAfter(text, letters), ...own.slice(1)], pen)}
      </strong>,
      ...drawAll(others, pen),
    ];
  if (rest === '' && own.length === 1)
    return [
      <strong key="lead" className={name} {...looks}>
        {lead}
      </strong>,
      ...drawAll(after, pen),
    ];
  return [
    mark,
    <strong key="bold">{drawAll([textAfter(text, letters), ...own.slice(1)], pen)}</strong>,
    ...drawAll(others, pen),
  ];
}

/** A pair. "48 s → 12 s" shows which one is true now. Without a place of its own for the name, its sign divides the two. */
function drawPair(nodes: readonly Nodes[], pen: Pen, isApart = true): ReactNode[] {
  const [first, ...others] = nodes;
  if (first?.type !== 'strong') return drawAll(nodes, pen);
  const [colon, values] = withoutSign(others);
  const [value, more] = values;
  const name = isApart
    ? draw(first, 0, { ...pen, colon })
    : [<Fragment key="name">{draw(first, 0, pen)}</Fragment>, colon];
  const change =
    value?.type === 'text' && !more && !isOpen(value, pen) && hasForm(pen.rules.forms, 'changes')
      ? changeIn(value.value)
      : undefined;
  if (value?.type !== 'text' || !change)
    return [name, <Fragment key="value">{drawAll(values, pen)}</Fragment>];
  const [from, arrow, to] = change;
  const start = value.value.length - from.length - arrow.length - to.length;
  const difference = differenceOf(from, to);
  return [
    name,
    value.value.slice(0, start) + /^\s*/.exec(from)?.[0],
    <del key="from">{from.trimStart()}</del>,
    arrow,
    <strong key="to">{to}</strong>,
    // It is no word of the text, as the count above a list.
    difference === undefined ? null : (
      <span key="difference" className="nd-markdown-difference nd" data-text={difference} />
    ),
  ];
}

const space: PhrasingContent = { type: 'text', value: ' ' };
/** Joins lines again: a new line is a space. */
const withSpace = (line: readonly PhrasingContent[], at: number): readonly PhrasingContent[] =>
  at === 0 ? line : [space, ...line];

/** The lines of a paragraph stay lines. */
const drawLines = (
  lines: readonly (readonly Nodes[])[],
  drawOne: (nodes: readonly Nodes[]) => ReactNode[],
): ReactNode[] =>
  lines.map((nodes, at) => (
    // oxlint-disable-next-line react/no-array-index-key -- a line is identified by its place
    <Fragment key={at}>
      {at === 0 ? null : <br />}
      {drawOne(nodes)}
    </Fragment>
  ));

/** The form of a paragraph that is a block of the text, or that has a form of its own. Most have none. */
function drawForm(node: Paragraph, key: number, outer: Pen): ReactElement | undefined {
  const { block, rules, depth } = outer;
  const pen = inLine(node.children, outer);
  const { forms } = rules;
  const [first, ...others] = node.children;
  // While a block of the text grows, its last line waits until it is sure. In a list, all of it waits.
  const isSure = !block.growing || depth === 1;
  if (first?.type !== 'strong') {
    const log = isSure && hasForm(forms, 'log') ? logIn(node) : undefined;
    return log && <p key={key}>{drawLines(log, (line) => drawAll(line, pen))}</p>;
  }
  const { form, names, point } = depth === 1 ? block : {};
  const lines = isSure ? linesIn(node.children) : [];
  if (lines.length > 1 && hasForm(forms, 'pairs') && lines.every((line) => isPair(line)))
    return (
      <p
        key={key}
        data-nd-form="pair"
        // As in paragraphs, the first two decide it, so a next line moves nothing.
        data-nd-names={names ?? roomOf(lines.slice(0, 2).map(([name]) => (name ? wordsIn(name) : '')))}
      >
        {drawLines(lines, (line) => drawPair(line, pen))}
      </p>
    );
  if (form === 'pair' && hasForm(forms, 'pairs'))
    return (
      <p key={key} data-nd-form="pair" data-nd-names={names}>
        {drawPair(node.children, pen)}
      </p>
    );
  if (form === 'summary' && hasForm(forms, 'summary'))
    return (
      <p key={key} data-nd-form="summary">
        {drawPair(node.children, pen)}
      </p>
    );
  if (form === 'head' && hasForm(forms, 'heads')) {
    const tone = headTone(block.source) ?? 'warning';
    const [colon, after] = withoutSign(others);
    return (
      <p key={key}>
        <strong
          className="nd-markdown-head nd"
          data-tone={tone}
          data-icon={signIcons[tone === 'success' ? 'passed' : 'warning']}
        >
          {drawNamed(first.children, colon, pen)}
        </strong>
        {drawAll(after, pen)}
      </p>
    );
  }
  const number = point === 'title' && hasForm(forms, 'points') ? numberOf(node) : undefined;
  if (number)
    return (
      <p key={key} data-nd-form="point" data-nd-next={number.shows === '01' ? undefined : ''}>
        {/* The text in the lines below the title stays below it. */}
        {drawLines(
          lines.slice(0, 1).concat(lines.length > 1 ? [lines.slice(1).flatMap(withSpace)] : []),
          (line) => (line === lines[0] ? drawLead(line, number, pen) : drawAll(line, pen)),
        )}
      </p>
    );
  return undefined;
}

/** The sign between a path and the words about it */
const fileSign = /^\s*[:—–-](?=\s|$)/;

/** A path, and at the end of its line how much changed. The brackets stay in the text for a copy. */
function drawFile(
  nodes: readonly Nodes[],
  lines: FileLines | undefined,
  largest: number,
  pen: Pen,
): ReactNode[] {
  const [path, text, ...others] = nodes;
  if (!path || text?.type !== 'text') return drawAll(nodes, pen);
  const about = text.value.slice(lines?.letters ?? 0);
  const sign = fileSign.exec(about)?.[0] ?? '';
  const words = [
    drawSign(sign),
    <Fragment key="words">
      {drawAll([textAfter(text, (lines?.letters ?? 0) + sign.length), ...others], pen)}
    </Fragment>,
  ];
  if (!lines) return [...drawAll([path], pen), ...words];
  const { added, removed, letters } = lines;
  const [, open, plus, between, minus, close] =
    /^(\s*\()(\+\d+)([ ,/]+)(.*)(\))$/.exec(text.value.slice(0, letters)) ?? [];
  return [
    ...drawAll([path], pen),
    <span key="lines" className="nd-markdown-lines nd">
      {open}
      <span className="nd-markdown-number nd-diff-plus nd" data-nd-zero={added === 0 ? '' : undefined}>
        {drawCount(plus, pen)}
      </span>
      {between}
      <span className="nd-markdown-number nd-diff-minus nd" data-nd-zero={removed === 0 ? '' : undefined}>
        {drawCount(minus, pen)}
      </span>
      {close}
      <ChangedBar
        added={pen.block.growing ? 0 : added}
        removed={pen.block.growing ? 0 : removed}
        largest={largest}
      />
    </span>,
    ...words,
  ];
}

/** With an empty line between two items, their texts are paragraphs. */
function drawItem(item: ListItem, isLoose: boolean, key: number, outer: Pen, form?: ListForm): ReactElement {
  const start = item.children[0];
  const pen =
    start?.type === 'paragraph'
      ? {
          ...inLine(start.children, outer),
          isReport: hasForm(outer.rules.forms, 'results') && isReport(start),
        }
      : outer;
  const lead = form?.leads?.[key];
  const drawWords = (nodes: readonly Nodes[]): ReactNode[] =>
    form?.kind === 'files'
      ? drawFile(nodes, fileLines(item), form.largest ?? 0, pen)
      : lead
        ? drawLead(nodes, lead, pen)
        : form?.kind === 'facts'
          ? drawPair(nodes, pen, !isLoose)
          : drawAll(nodes, pen);
  const box =
    typeof item.checked === 'boolean' ? (
      <Fragment key="box">
        <span className="nd-markdown-gone nd" aria-hidden="true" data-nd-copied="">
          {item.checked ? '[x]' : '[ ]'}
        </span>
        <span
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the CSS draws it, and it has no address
          role="img"
          aria-label={item.checked ? pen.words.taskDone : pen.words.taskOpen}
          className={
            item.checked ? 'nd-markdown-task nd-task-check nd-icon nd' : 'nd-markdown-task nd-task-mark nd'
          }
          data-state={item.checked ? 'done' : 'open'}
          data-icon={item.checked ? CheckIcon.glyph : undefined}
        />
      </Fragment>
    ) : null;
  const [first, ...rest] = item.children;
  const text =
    first?.type === 'paragraph' ? (
      isLoose ? (
        <p key="text">
          {box}
          {box ? ' ' : null}
          {drawWords(first.children)}
        </p>
      ) : (
        <Fragment key="text">
          {box}
          {box ? ' ' : null}
          {drawWords(first.children)}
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
          <Fragment key={at}>{drawAll(node.children, inLine(node.children, outer))}</Fragment>
        ) : (
          draw(node, at, outer)
        ),
      )}
    </li>
  );
}

function drawList(node: List, key: number, pen: Pen): ReactElement {
  const isLoose = node.spread === true || node.children.some(({ spread }) => spread === true);
  // After a space at its end, the last point can still get its words.
  const isGrowing =
    pen.block.growing && pen.block.source.slice(node.position?.end.offset ?? Infinity).trim() === '';
  const found = pen.rules.forms === false ? undefined : formOf(node, isGrowing, pen.words.states);
  const form = found && hasForm(pen.rules.forms, found.kind) ? found : undefined;
  const list = createElement(
    node.ordered ? 'ol' : 'ul',
    {
      key,
      start: node.ordered && node.start !== 1 ? (node.start ?? undefined) : undefined,
      'data-nd-form': form && (form.isSign === false ? 'words' : form.kind),
      // The places are the same, but the lines come at the end.
      'data-nd-growing': form && pen.block.growing ? '' : undefined,
      'data-nd-added': form?.digits?.[0],
      'data-nd-removed': form?.digits?.[1],
    },
    node.children.map((item, at) => drawItem(item, isLoose, at, pen, form)),
  );
  const counts = form ? countsOf(form) : [];
  if (counts.length === 0) return list;
  const all = counts.map(([state, count]) => ({
    state,
    text: `${String(count)} ${pen.words.states[state]}`,
    tone: stateTones[state],
  }));
  return (
    <div key={key}>
      {/* These are no words of the text, so they are not in a copy and "Find" does not count them. */}
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- it is a line of texts and no picture */}
      <p role="img" aria-label={all.map(({ text }) => text).join(', ')} className="nd-markdown-counts nd">
        {all.map(({ state, text, tone }) => (
          <span
            key={state}
            className="nd-markdown-count nd"
            data-text={text}
            data-tone={pen.block.growing || tone === 'success' ? 'neutral' : tone}
          />
        ))}
      </p>
      {list}
    </div>
  );
}

/** "**It works.** More words", and not "**Note:** more words" */
const isSentence = (bold: Strong, isAlone: boolean): boolean =>
  /[.!?]$/.test(wordsIn(bold).trimEnd()) || isAlone;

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
      const nodes = cell ? drawAll(cell.children, { ...inLine(cell.children, pen), inCell: true }) : [];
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
  const growing = pen.block.growing && isOpen(node, pen);
  const own = blocks && [language, languageOf(lang)].find((name) => Object.hasOwn(blocks, name));
  const Own = own === undefined ? undefined : blocks?.[own];
  if (own === undefined || !Own)
    return <MarkdownCode key={key} text={text} language={language} growing={growing} />;
  // The component gets the name that it is for.
  return <Own key={key} text={text} language={own} growing={growing} />;
}

function draw(node: Nodes, key: number, pen: Pen): ReactNode {
  switch (node.type) {
    case 'text':
      return drawText(node, pen);
    case 'paragraph': {
      const drawn = drawForm(node, key, pen);
      if (drawn) return drawn;
      const own = {
        ...inLine(node.children, pen),
        isReport: hasForm(pen.rules.forms, 'results') && isReport(node),
      };
      const [first, ...others] = node.children;
      const isLead = pen.block.isLead === true && pen.depth === 1 && hasForm(pen.rules.forms, 'lead');
      if (!isLead || first?.type !== 'strong' || !isSentence(first, others.length === 0))
        return element('p', key, node.children, own);
      return (
        <p key={key}>
          <strong className="nd-markdown-lead nd">{drawAll(first.children, own)}</strong>
          {drawAll(others, own)}
        </p>
      );
    }
    case 'heading':
      return createElement(
        `h${String(node.depth)}`,
        { key, id: pen.block.part, tabIndex: pen.block.part === undefined ? undefined : -1 },
        drawAll(node.children, inLine(node.children, pen)),
      );
    case 'strong': {
      const { colon, ...inner } = pen;
      const drawInside = (one: Pen): ReactNode[] =>
        colon === undefined ? drawAll(node.children, one) : drawNamed(node.children, colon, one);
      const asks = pen.rules.bold !== undefined && !pen.inLink && !isOpen(node, pen);
      const words = asks ? wordsIn(node) : '';
      const target = asks ? pen.rules.bold?.(words, placeOf(pen, node, 0, words.length)) : undefined;
      const own = pen.isLine === true ? 'nd-markdown-strong nd' : undefined;
      const plain = createElement('strong', { key, className: own }, drawInside(inner));
      if (!target) return plain;
      const inside = (
        <strong className="nd-markdown-strong nd">{drawInside({ ...inner, inLink: true })}</strong>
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
            {text ? drawAll(text, inLine(text, pen)) : null}
          </p>
          {drawAll(text ? others : node.children, pen)}
        </blockquote>
      );
    }
    case 'inlineCode': {
      const target =
        pen.inLink || isOpen(node, pen)
          ? undefined
          : pen.rules.code?.(node.value, placeOf(pen, node, 0, node.value.length));
      const code = pen.inCell === true ? atSlashes(node.value) : node.value;
      // In a part of Nodaic, a plain `code` is not an element of the text any more, so it needs its class.
      const inside = (
        <code key={key} className="nd-code nd">
          {code}
        </code>
      );
      const plain = pen.isLine === true ? inside : <code key={key}>{code}</code>;
      return targetOf(target, key, node.value, plain, pen, inside);
    }
    case 'code':
      return drawCode(node.value, node.lang, node, key, pen);
    case 'math':
      // An application can have a component of its own for the language.
      if (node.isCode === true && pen.rules.blocks && Object.hasOwn(pen.rules.blocks, mathLanguage))
        return drawCode(node.value, mathLanguage, node, key, pen);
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
      return drawImage(node.url, node.title, node, key, pen);
    case 'linkReference': {
      const link = pen.block.links?.get(node.identifier);
      return link ? drawLink(link.url, link.title, node, key, pen) : wordsIn(node);
    }
    case 'imageReference': {
      const link = pen.block.links?.get(node.identifier);
      return link ? drawImage(link.url, link.title, node, key, pen) : (node.alt ?? '');
    }
    case 'footnoteReference':
      return drawMark(node.identifier, node.label ?? node.identifier, key, pen);
    case 'list':
      return drawList(node, key, pen);
    case 'table':
      return drawTable(node, key, pen);
    default:
      // The addresses and the footnotes. All other kinds have a parent above.
      return null;
  }
}

export type PenBase = Pick<Pen, 'rules' | 'words' | 'locale' | 'entry' | 'answers'>;

const penOf = (block: MarkdownBlock, base: PenBase): Pen => ({
  ...base,
  block,
  end: block.growing ? treeOf(block).end : Infinity,
  inLink: false,
  marks: new Map(),
  line: [],
  depth: 0,
});

const isShown = (node: RootContent): boolean =>
  node.type !== 'definition' && node.type !== 'footnoteDefinition';

/** The block as the rules want it */
const blockFor = (block: MarkdownBlock, { forms }: MarkdownRules): MarkdownBlock =>
  hasForm(forms, 'formulas') ? block : withoutFormulas(block);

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
                  {drawAll(last.children, inLine(last.children, pen))}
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

/** The title of a text, and links to its parts. The words of a link are no words of the text, so "Find" has each title once. */
function drawIndex({ parts = [] }: MarkdownBlock, title: ReactNode, words: MarkdownWords): ReactElement {
  return (
    <div data-nd-index="">
      {title}
      <nav aria-label={words.index} className="nd-markdown-index nd">
        {parts.map(({ id, words: name }) => (
          <a
            key={id}
            href={`#${id}`}
            aria-label={name}
            data-text={name}
            className="nd-markdown-part nd"
            onClick={goTo}
          />
        ))}
      </nav>
    </div>
  );
}

export function drawBlock(block: MarkdownBlock, base: PenBase): ReactElement {
  if (block.kind === 'notes') return drawNotes(block, base);
  if (block.kind === 'index' && hasForm(base.rules.forms, 'index'))
    return drawIndex(
      block,
      block.source === '' ? null : drawAll(treeOf(block).root.children, penOf(block, base)),
      base.words,
    );
  // A provider below the cut wants no index.
  if (block.kind === 'index' && block.source === '') return <div hidden />;
  const nodes = treeOf(block).root.children.filter(isShown);
  const [only, more] = drawAll(nodes, penOf(block, base));
  const isBelow = (block.point === 'below' || block.point === 'first') && hasForm(base.rules.forms, 'points');
  // The list around it counts on one element.
  if (isValidElement<Record<string, unknown>>(only) && more === undefined) {
    if (!isBelow) return only;
    // A component does not take an attribute, so it gets an element around it.
    return typeof only.type === 'string' ? (
      cloneElement(only, { 'data-nd-below': block.point })
    ) : (
      <div data-nd-below={block.point}>{only}</div>
    );
  }
  return isBelow ? (
    <div data-nd-below={block.point}>{drawAll(nodes, penOf(block, base))}</div>
  ) : (
    <div>{drawAll(nodes, penOf(block, base))}</div>
  );
}

/** What a block can have that is no element. None of them has hooks. */
const pure: ReadonlySet<unknown> = new Set([ChangedBar, FileLink, Link, RuleLink]);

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
  one.rules === two.rules &&
  one.words === two.words &&
  one.locale === two.locale &&
  // An application makes new entries for each visit.
  sameValue(one.entry, two.entry);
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
    const rules = useRules(own);
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it is always a block of the own `cut`
    const block = blockFor(given as MarkdownBlock, rules);
    const words = useMarkdownWords();
    const { locale } = useWords();
    const isStarted = useStarted();
    // HTML of a server, and a block that grew, stay as they are until they leave the page. So a selected text stays too.
    const [isLive, setLive] = useState(block.growing || !isStarted);
    const base = { rules, words, locale, entry: about };
    const made = isLive ? undefined : stillOf(block, base);
    const answers = made?.answers;
    useEffect(() => {
      watchSame();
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

const lineBlock: MarkdownBlock = {
  at: 0,
  kind: 'text',
  text: '',
  source: '',
  end: 1,
  growing: false,
  isPlain: false,
  defines: false,
};

/** The parts of one line, without an element around them. In a button, nothing is a link, as in a link. */
export const drawLine = (nodes: readonly Nodes[], base: PenBase, inButton: boolean): ReactNode[] =>
  drawAll(nodes, {
    ...penOf(lineBlock, base),
    rules: { ...base.rules, forms: false, lineBreaks: false },
    line: nodes,
    inLink: inButton,
    isLine: true,
  });
