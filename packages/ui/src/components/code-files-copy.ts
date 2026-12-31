// A selected text and a found text: from the page to the data, and back.
import type { DrawnSlices } from './code-files-lines.tsx';
import type { CodePlan } from './code-files-plan.ts';

interface Point {
  file: string;
  /** The place of the line in the file. */
  at: number;
  letter: number;
}

const textIn = (row: Element): Element | null => row.querySelector('.nd-listing-text');

function pointAt(
  view: Element,
  drawn: DrawnSlices,
  node: Node,
  offset: number,
  isEnd: boolean,
): Point | undefined {
  if (!view.contains(node)) return undefined;
  const line = drawn.lineOf(node);
  const text = line && textIn(line.row);
  if (line && text) {
    const range = document.createRange();
    range.selectNodeContents(text);
    const side = range.comparePoint(node, offset);
    if (side < 0) return { ...line, letter: 0 };
    if (side === 0) range.setEnd(node, offset);
    return { ...line, letter: range.toString().length };
  }
  // The end is in a head, a bar or a remark. Then the lines after it, or before it, are the selected ones.
  const point = document.createRange();
  point.setStart(node, offset);
  const rows = [...view.querySelectorAll('.nd-listing-slice > .nd-listing-line')];
  const isAfter = (row: Element): boolean => point.comparePoint(row, 0) > 0;
  const row = isEnd ? rows.findLast((each) => !isAfter(each)) : rows.find(isAfter);
  const own = drawn.lineOf(row ?? null);
  return own && { ...own, letter: isEnd ? Infinity : 0 };
}

/** What is no line. A copy inside of it stays as it is. */
const inPlace = (node: Node): Element | null | undefined =>
  (node instanceof Element ? node : node.parentElement)?.closest(
    '.nd-listing-inner, .nd-listing-head, .nd-listing-gone',
  );

/**
 * The selected lines without numbers, signs, heads and remarks, also of the lines that are not in the page. Nothing if the
 * selection is in one line, or outside of the view.
 */
export function selectedText(
  view: Element,
  drawn: DrawnSlices,
  { files, pieces }: CodePlan,
): string | undefined {
  const selection = document.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return undefined;
  const { startContainer, startOffset, endContainer, endOffset } = selection.getRangeAt(0);
  const own = inPlace(startContainer);
  if (own && own === inPlace(endContainer)) return undefined;
  const from = pointAt(view, drawn, startContainer, startOffset, false);
  const to = pointAt(view, drawn, endContainer, endOffset, true);
  if (!from || !to || (from.file === to.file && from.at === to.at)) return undefined;
  const texts: string[] = [];
  let isIn = false;
  for (const piece of pieces) {
    if (piece.kind !== 'lines') continue;
    const last = piece.at + piece.to - piece.from - 1;
    if (!isIn && (piece.file !== from.file || last < from.at)) continue;
    for (let at = piece.at; at <= last; at += 1) {
      const isStart = piece.file === from.file && at === from.at;
      const isEnd = piece.file === to.file && at === to.at;
      isIn ||= isStart;
      const line = piece.from + at - piece.at;
      if (isIn && piece.source.kind(line) !== 'no-newline')
        texts.push(piece.source.text(line).slice(isStart ? from.letter : 0, isEnd ? to.letter : undefined));
      if (isEnd) return files.has(from.file) ? texts.join('\n') : undefined;
    }
  }
  return texts.length > 0 ? texts.join('\n') : undefined;
}

/** A part of the text of a line that is in the page. */
export function rangeIn(row: Element | undefined, from: number, to: number): Range | undefined {
  const text = row && textIn(row);
  if (!text) return undefined;
  const range = document.createRange();
  const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
  let start = 0;
  let open = false;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const end = start + (node.nodeValue?.length ?? 0);
    if (!open && from < end) {
      range.setStart(node, Math.max(0, from - start));
      open = true;
    }
    if (open && to <= end) {
      range.setEnd(node, Math.max(0, to - start));
      return range;
    }
    start = end;
  }
  return undefined;
}

interface Highlights {
  found: Highlight;
  current: Highlight;
}

/** The name is made here, because the build reads each complete `nd-` text as a class. */
const named = (name: string): Highlight => {
  const old = CSS.highlights.get(`nd-code-${name}`);
  if (old) return old;
  const own = new Highlight();
  CSS.highlights.set(`nd-code-${name}`, own);
  return own;
};

/** The marks of all views, or nothing if the browser cannot do it. */
export function highlights(): Highlights | undefined {
  if (typeof Highlight === 'undefined' || !('highlights' in CSS)) return undefined;
  return { found: named('found'), current: named('current') };
}
