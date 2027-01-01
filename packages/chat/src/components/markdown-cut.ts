import type { TextBlock, TextCut } from './text-format.ts';
import { closeEnd } from './markdown-end.ts';
import { definitionsIn, nameOfLabel, noteMarksIn, type Address, type Definitions } from './markdown-tree.ts';
import { allParts, withParts, withPoints, type MarkdownPart, type PartsWanted } from './markdown-parts.ts';
import { isUnsure, isWaiting, runOf, type Around, type Run } from './markdown-runs.ts';
import { isTooDense, mostBoxes, Structure, type BlockKind } from './markdown-structure.ts';

/** The place of a footnote for the marks of one block. */
export interface NoteMark {
  number: number;
  /** How many marks of the same footnote are before this block. */
  before: number;
}

export interface NoteText {
  id: string;
  number: number;
  /** All marks in the text. Each one gets a link back. */
  marks: number;
  /** The block that has the footnote */
  block: MarkdownBlock;
}

export interface MarkdownBlock extends TextBlock, Readonly<Run> {
  /** Where it starts in the text. It is its key while the text grows. */
  readonly at: number;
  readonly kind: BlockKind | 'notes' | 'index';
  /** The text for the parser. In a text that grows, the last block gets its end. */
  readonly source: string;
  /** Where the known part of `source` ends */
  readonly end: number;
  readonly growing: boolean;
  /** An attack: the parser would need too long, so the block is a plain text. */
  readonly isPlain: boolean;
  /** Its text has no formulas, see `withoutFormulas`. */
  readonly noFormulas?: boolean;
  readonly defines: boolean;
  /** The labels in it that other blocks define, as the text writes them */
  readonly labels?: readonly string[];
  readonly links?: ReadonlyMap<string, Address>;
  readonly marks?: ReadonlyMap<string, NoteMark>;
  /** Makes the ids of the footnotes different from the ones of other texts. */
  readonly scope?: string;
  /** The footnotes, in the last block */
  readonly notes?: readonly NoteText[];
  /** The titles that an `index` names */
  readonly parts?: readonly MarkdownPart[];
  /** The id of a title that the index names */
  readonly part?: string;
  /** "**1. Title**" with more of them after it, or a block below one of them. `first` is directly below it. */
  readonly point?: 'title' | 'first' | 'below';
  /** The first words of a long text, in bold */
  readonly isLead?: boolean;
}

/** What the next cut continues from. */
interface Reading {
  /** The complete blocks */
  closed: MarkdownBlock[];
  structure: Structure;
  /** Where the open block starts */
  start: number;
  /** The first letter that was not read. The line before it is complete. */
  next: number;
}

/** What the complete blocks give to the others, and what they became with it. */
interface Shown {
  links: ReadonlyMap<string, Address>;
  /** The block with the text of each footnote */
  notes: ReadonlyMap<string, MarkdownBlock>;
  /** How many complete blocks are in it */
  read: number;
  blocks: readonly MarkdownBlock[];
  counts: ReadonlyMap<string, NoteMark>;
  scope: string;
}

export interface MarkdownCut extends TextCut {
  readonly blocks: readonly MarkdownBlock[];
  readonly text: string;
  readonly growing: boolean;
  /** It grew on the page, so it has nothing that would move its words. */
  readonly grew: boolean;
  readonly wanted: PartsWanted;
  readonly reading: Reading;
  /** The last blocks, which can still change, without the addresses of others */
  readonly open: readonly MarkdownBlock[];
  /** What the complete blocks give, and `shown` with what the last one gives too */
  readonly given: Given;
  readonly shown: Shown;
  readonly notes: MarkdownBlock | undefined;
}

type Facts = Pick<Structure, 'kind' | 'defines' | 'depth'>;

function blockOf(text: string, at: number, { kind, defines, depth }: Facts): MarkdownBlock {
  const own = text.trimEnd();
  return {
    at,
    text: own,
    source: own,
    end: own.length + 1,
    kind,
    defines,
    isPlain: depth > mostBoxes || isTooDense(own),
    growing: false,
  };
}

const aroundOf = (before: readonly MarkdownBlock[]): Around => ({
  before: before.at(-1),
  isFirst: before.length === 0,
});

/** Reads all complete lines, and then the last one with a copy, because it can still change. */
function read(
  text: string,
  from: Reading,
): { reading: Reading; blocks: MarkdownBlock[]; last: Structure; start: number } {
  const closed = [...from.closed];
  const structure = from.structure.copy();
  let { start, next } = from;
  const line = (into: Structure, end: number, to: MarkdownBlock[]): void => {
    const { kind, defines, depth } = into;
    const own = text.slice(next, end);
    if (!into.read(own)) return;
    if (start !== -1) {
      const block = blockOf(text.slice(start, next), start, { kind, defines, depth });
      // Most blocks do not start in bold.
      const run = block.source.startsWith('**')
        ? runOf(block, aroundOf(to), { line: own, kind: into.kind })
        : undefined;
      to.push(run?.form ? { ...block, ...run } : block);
    }
    start = next;
  };
  for (let end = text.indexOf('\n', next); end !== -1; end = text.indexOf('\n', next)) {
    line(structure, end, closed);
    next = end + 1;
  }
  const reading = { closed, structure, start, next };
  if (next === text.length) return { reading, blocks: closed, last: structure, start };
  const last = structure.copy();
  const blocks = [...closed];
  line(last, text.length, blocks);
  return { reading, blocks, last, start };
}

const definitions = new WeakMap<MarkdownBlock, Definitions>();

function definitionsOf(block: MarkdownBlock): Definitions {
  const known = definitions.get(block) ?? definitionsIn(block.source);
  definitions.set(block, known);
  return known;
}

/** What nobody sees: a comment, and what a block only gives to others. */
function isShown(block: MarkdownBlock): boolean {
  if (block.growing && block.source.trim() === '') return false;
  if (block.kind === 'html' && block.source.includes('<!--'))
    return block.source.replaceAll(/<!--[^]*?(?:-->|$)/g, '').trim() !== '';
  return !block.defines || block.isPlain || !definitionsOf(block).isAll;
}

const none: ReadonlyMap<string, string> = new Map();
const labels = new WeakMap<MarkdownBlock, ReadonlyMap<string, string>>();

/** Each `[…]` of a block that can name an address or a footnote: the name to compare, and how the text writes it. */
function labelsIn(block: MarkdownBlock): ReadonlyMap<string, string> {
  const known = labels.get(block);
  if (known) return known;
  const found = new Map<string, string>();
  if (!block.isPlain && block.source.includes(']'))
    for (const [, label = ''] of block.source.matchAll(/\[((?:[^[\]\\]|\\[^]){1,999})\]/g))
      found.set(nameOfLabel(label), label);
  const result = found.size > 0 ? found : none;
  labels.set(block, result);
  return result;
}

/** A short name for a text, always the same one, also on the server. */
function nameOf(text: string): string {
  let hash = 0;
  for (let at = 0; at < text.length; at += 1) hash = (Math.imul(hash, 31) + text.charCodeAt(at)) | 0;
  return (hash >>> 0).toString(36);
}

/** Objects of a few plain values, or lists and maps of them */
function isSame(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  const one = a instanceof Map ? [...a] : Object.entries(a);
  const two = b instanceof Map ? [...b] : Object.entries(b);
  return (
    one.length === two.length &&
    one.every(([key, value], at) => key === two[at]?.[0] && isSame(value, two[at]?.[1]))
  );
}

type Given = Pick<Shown, 'links' | 'notes'>;

/** The same object if the block gives nothing new. */
function withDefinitions(given: Given, block: MarkdownBlock): Given {
  if (!block.defines || block.isPlain) return given;
  const own = definitionsOf(block);
  const links = [...own.links].filter(([id]) => !given.links.has(id));
  const notes = [...own.notes].filter((id) => !given.notes.has(id));
  if (links.length + notes.length === 0) return given;
  return {
    links: new Map([...given.links, ...links]),
    notes: new Map([...given.notes, ...notes.map((id) => [id, block] as const)]),
  };
}

const nothing: Given = { links: new Map(), notes: new Map() };
/** What each block became the last time */
const lastOf = new WeakMap<MarkdownBlock, MarkdownBlock>();

/** Adds blocks to what is shown. A block stays the same object if the addresses and the numbers that it names did not change. */
function show(before: Shown, blocks: readonly MarkdownBlock[], inNotes = false): Shown {
  const { links, notes } = before;
  const shown = [...before.blocks];
  const counts = new Map(before.counts);
  let { scope } = before;
  const withOwn = (block: MarkdownBlock): MarkdownBlock => {
    const all = links.size + notes.size > 0 ? labelsIn(block) : none;
    if (all.size === 0) return block;
    const known = [...all].filter(([id]) => links.has(id) || (id.startsWith('^') && notes.has(id.slice(1))));
    if (known.length === 0) return block;
    const ownLabels = known.map(([, label]) => label);
    const ownLinks = known.flatMap(([id]): [string, Address][] => {
      const link = links.get(id);
      return link ? [[id, link]] : [];
    });
    const marks = new Map<string, NoteMark>();
    const names = known.some(([id]) => id.startsWith('^')) ? noteMarksIn(block.source, ownLabels) : [];
    if (names.length > 0) scope ||= nameOf(`${String(block.at)} ${block.text.slice(0, 1000)}`);
    for (const id of names) {
      const count = counts.get(id) ?? { number: counts.size + 1, before: 0 };
      if (!marks.has(id)) marks.set(id, count);
      counts.set(id, { ...count, before: count.before + 1 });
    }
    const made = { ...block, labels: ownLabels, links: new Map(ownLinks), marks, scope };
    const old = lastOf.get(block);
    const next = old && isSame(old, made) ? old : made;
    lastOf.set(block, next);
    return next;
  };
  for (const block of blocks) if (inNotes || isShown(block)) shown.push(withOwn(block));
  return { links, notes, read: before.read + blocks.length, blocks: shown, counts, scope };
}

/** The block with the footnotes, in the order of their marks. */
function notesOf(shown: Shown): MarkdownBlock | undefined {
  const texts: Omit<NoteText, 'marks'>[] = [];
  let now = shown;
  // Each step can find more of them, because a footnote can have marks too.
  for (let at = 0; at < now.counts.size; at += 1) {
    const [id = '', { number } = { number: 0 }] = [...now.counts][at] ?? [];
    const block = now.notes.get(id);
    if (!block) continue;
    now = show({ ...now, blocks: [] }, [block], true);
    texts.push({ id, number, block: now.blocks[0] ?? block });
  }
  if (texts.length === 0) return undefined;
  return {
    ...blockOf('', Infinity, { kind: 'text', defines: false, depth: 0 }),
    kind: 'notes',
    scope: shown.scope,
    notes: texts.map(({ id, number, block }) => ({
      id,
      number,
      block,
      marks: now.counts.get(id)?.before ?? 0,
    })),
  };
}

/** Cuts a Markdown text into blocks that draw the same alone as in the complete text. `wanted`: what only a complete text can have. */
export function cut(
  text: string,
  growing: boolean,
  last?: TextCut,
  wanted: PartsWanted = allParts,
): MarkdownCut {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it is always a cut of this function
  const old = last as MarkdownCut | undefined;
  if (old?.text === text && old.growing === growing && isSame(old.wanted, wanted)) return old;
  const goesOn = old !== undefined && text.startsWith(old.text);
  const from = goesOn ? old.reading : { closed: [], structure: new Structure(), start: -1, next: 0 };
  const { reading, blocks, last: end, start } = read(text, from);
  // What was read again, or all of a different text: what is equal at the same place stays the same object.
  const before = new Map(
    old && (goesOn ? old.open : [...old.reading.closed, ...old.open]).map((block) => [block.at, block]),
  );
  const keep = (block: MarkdownBlock): MarkdownBlock => {
    const same = before.get(block.at);
    return same?.text === block.text && isSame(same, block) ? same : block;
  };
  const known = goesOn ? old.reading.closed.length : 0;
  const open = blocks.slice(reading.closed.length);
  for (let at = known; at < reading.closed.length; at += 1) {
    const block = reading.closed[at];
    if (block) reading.closed[at] = keep(block);
  }
  if (start !== -1) {
    const own = blockOf(text.slice(start), start, end);
    // After an empty line, only a list, a footnote and code with spaces before it can go on.
    const canGrow = growing && !(end.leaf === 'none' && end.boxes.length === 0 && text.endsWith('\n'));
    const ready = canGrow ? closeEnd(text.slice(start), end) : undefined;
    const above = blocks.at(-1);
    const around = aroundOf(blocks);
    if (growing && above && start === reading.next && isUnsure(above, text.slice(start))) {
      // The block above stays the last one, until this line says what both are.
      if (isWaiting(above, { before: blocks.at(-2), isFirst: blocks.length === 1 }))
        open[open.length - 1] = { ...above, growing };
    } else {
      const run = runOf(own, around);
      // While it grows, only what it cannot lose
      const sure = !ready || run.form === 'pair' ? run : {};
      open.push(
        ready
          ? { ...own, ...sure, source: ready.text, end: ready.end, growing }
          : { ...own, ...sure, growing: growing && isWaiting(own, around) },
      );
    }
  }
  for (const [at, block] of open.entries()) open[at] = keep(block);
  const closedGiven = reading.closed.slice(known).reduce(withDefinitions, goesOn ? old.given : nothing);
  const given = open.reduce(withDefinitions, closedGiven);
  // With the same addresses as before, only the new blocks need a look.
  const isSameGiven = goesOn && given.links === old.shown.links && given.notes === old.shown.notes;
  const first = isSameGiven ? old.shown : { ...given, read: 0, blocks: [], counts: new Map(), scope: '' };
  const shown = show(first, reading.closed.slice(first.read));
  const all = show(shown, open);
  const notes = all.counts.size > 0 ? notesOf(all) : undefined;
  const ownNotes = notes && old?.notes && isSame(old.notes, notes) ? old.notes : notes;
  const grew = growing || (goesOn && old.grew);
  const pointed = grew || !wanted.points || !text.includes('**1.') ? all.blocks : withPoints(all.blocks);
  const shownBlocks = grew ? pointed : withParts(pointed, nameOf, wanted);
  return {
    blocks: ownNotes ? [...shownBlocks, ownNotes] : shownBlocks,
    text,
    growing,
    grew,
    wanted,
    reading,
    open,
    given: closedGiven,
    shown,
    notes: ownNotes,
  };
}

/** A cut that remembers the last one. */
export function cutter(): (text: string, growing: boolean, wanted: PartsWanted) => MarkdownCut {
  let last: MarkdownCut | undefined;
  return (text, growing, wanted) => {
    last = cut(text, growing, last, wanted);
    return last;
  };
}
