import type { MarkdownBlock } from './markdown-cut.ts';
import { guess } from './markdown-guess.ts';
import { seenWords } from './markdown-seen.ts';

// What only a complete text can have: links to its titles, and a first sentence that stands out. A text that grew on the page
// does not get them, because its words would move.

export interface MarkdownPart {
  id: string;
  words: string;
}

/** What the rules of the application want */
export interface PartsWanted {
  index: boolean;
  lead: boolean;
  points: boolean;
}
export const allParts: PartsWanted = { index: true, lead: true, points: true };

/** The start of the id of each title that the index names */
export const partStart = 'md-part-';
/** A text needs this many titles for an index, with the one of the text itself. */
const fewestTitles = 4;
/** More links than this are no help. */
const mostTitles = 50;
/** A shorter text is in the view with all of its titles. In pixels, for the width of an answer. */
const longText = 900;
const usualWidth = 760;

const levelOf = ({ source }: MarkdownBlock): number => /^ {0,3}(#{1,6})/.exec(source)?.[1]?.length ?? 1;

function isLong(blocks: readonly MarkdownBlock[]): boolean {
  let height = 0;
  return blocks.some((block) => (height += guess(block, usualWidth)) > longText);
}

type Mark = Pick<MarkdownBlock, 'part' | 'point'>;
const marked = new WeakMap<MarkdownBlock, MarkdownBlock>();

/** The same object each time, so a block that did not change is not drawn again. */
function withMark(block: MarkdownBlock, mark: Mark): MarkdownBlock {
  const known = marked.get(block);
  if (known && known.part === mark.part && known.point === mark.point) return known;
  const made = { ...block, ...mark };
  marked.set(block, made);
  return made;
}

const pointStart = /^ {0,3}\*\*(\d{1,2})\.[ \t]+[^\s*]/;

/** Paragraphs that start with "**1. Title**", "**2. Title**" and so on, and the blocks below each of them but the last one. */
export function withPoints(blocks: readonly MarkdownBlock[]): readonly MarkdownBlock[] {
  const marks = new Map<MarkdownBlock, Mark>();
  let titles: number[] = [];
  const end = (): void => {
    const [first, second] = titles;
    const last = titles.at(-1);
    if (first !== undefined && second !== undefined && last !== undefined)
      for (const [at, block] of blocks.slice(first, last + 1).entries()) {
        const below = titles.includes(first + at - 1) ? 'first' : 'below';
        marks.set(block, { point: titles.includes(first + at) ? 'title' : below });
      }
    titles = [];
  };
  for (const [at, block] of blocks.entries()) {
    if (block.kind === 'heading' || block.kind === 'rule') end();
    if (block.kind !== 'text') continue;
    const number = Number(pointStart.exec(block.source)?.[1] ?? 0);
    if (number === 0) continue;
    if (number !== titles.length + 1) end();
    if (number === titles.length + 1) titles.push(at);
  }
  end();
  if (marks.size === 0) return blocks;
  return blocks.map((block) => {
    const mark = marks.get(block);
    return mark ? withMark(block, mark) : block;
  });
}

/** Adds the index and the mark of the first sentence. */
export function withParts(
  blocks: readonly MarkdownBlock[],
  nameOf: (text: string) => string,
  wanted: PartsWanted,
): readonly MarkdownBlock[] {
  const [first] = blocks;
  if (!first || !isLong(blocks)) return blocks;
  const titles = blocks.filter(({ kind }) => kind === 'heading');
  if (titles.length < fewestTitles)
    return wanted.lead && first.kind === 'text' && first.source.startsWith('**')
      ? [{ ...first, isLead: true }, ...blocks.slice(1)]
      : blocks;
  if (!wanted.index) return blocks;
  const isTitle =
    first === titles[0] && titles.every((one) => one === first || levelOf(one) > levelOf(first));
  const others = isTitle ? titles.slice(1) : titles;
  const level = others.reduce((least, one) => Math.min(least, levelOf(one)), 6);
  const same = others.filter((one) => levelOf(one) === level);
  if (same.length > mostTitles) return blocks;
  const named = same.filter((one) => seenWords(one).trim() !== '');
  if (named.length + Number(isTitle) < fewestTitles) return blocks;
  const scope = nameOf(`${String(first.at)} ${named.map(({ text }) => text).join('\n')}`);
  const ids = new Map(named.map((one, at) => [one, `${partStart}${scope}-${String(at + 1)}`]));
  const parts = named.map((one): MarkdownPart => ({ id: ids.get(one) ?? '', words: seenWords(one).trim() }));
  const all = blocks.map((block) => {
    const id = ids.get(block);
    return id === undefined ? block : withMark(block, { part: id });
  });
  if (isTitle) return [{ ...first, kind: 'index', parts }, ...all.slice(1)];
  const alone: MarkdownBlock = {
    at: -1,
    kind: 'index',
    text: '',
    source: '',
    end: 1,
    growing: false,
    isPlain: false,
    defines: false,
    parts,
  };
  return [alone, ...all];
}
