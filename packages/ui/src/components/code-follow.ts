// Follows the scroll position of a code view. It says which lines are in the page, gives the empty places above and below
// them their height, and holds the line that a person reads while heights change. Without React.

import {
  cellsOf,
  evenHeights,
  groupSize,
  longestLine,
  ownHeights,
  rowsOf,
  textOf,
  textParts,
  type Heights,
} from './code-lines.ts';
import { flash } from './flash.ts';

/** The lines in the page. */
export interface Shown {
  first: number;
  last: number;
  /** Lines outside of them with an end of the selected text. Without them, the browser loses the selection. */
  kept: readonly number[];
}

export interface CodeContent {
  lines: readonly string[];
  wrap: boolean;
  /** All lines are in the page, in groups that the browser skips while they are far away. */
  whole: boolean;
}

export interface CodeHost {
  /** The element that scrolls. */
  view: HTMLElement;
  /** The element with the lines and the empty places. */
  list: HTMLElement;
  /** As wide as a letter and as high as a line. */
  probe: HTMLElement;
  /** Draws these lines, before it returns. */
  show: (shown: Shown) => void;
  /** Other lines are near the screen now, and all of them were in the page before. */
  onNear: () => void;
}

export interface CodeFollower {
  /** The lines in the page are new. */
  update: (content: CodeContent, shown: Shown) => void;
  /** Goes to some lines and lights them. */
  goTo: (first: number, last: number, light: boolean) => void;
  /** Scrolls only if the line is not on the screen. */
  reveal: (line: number) => void;
  /** Scrolls to the side until a part of a line shows. */
  revealPart: (range: Range | undefined) => void;
  /** The first line that is completely on the screen. */
  firstLine: () => number;
  isShown: (first: number, last: number) => boolean;
  /** The first and the last line near the screen. */
  near: () => readonly [first: number, last: number];
  selectAll: () => void;
  end: () => void;
}

/** Letters. The CSS has the same number for a line that wraps. */
const indent = 4;
/** The lines in the page start at a multiple of this, so not each small scroll draws. */
const step = 10;

/** Before the page starts, a line has this height. The CSS has the same: 1.328125rem. */
export const lineHeight = 21.25;

export const firstShown: Shown = { first: 1, last: 60, kept: [] };

const partOf = (row: Element | null): Element | null => row?.querySelector('[data-nd-text]') ?? null;

export function followCode(host: CodeHost): CodeFollower {
  const { view, list, probe } = host;
  let content: CodeContent = { lines: [], wrap: false, whole: false };
  let shown = firstShown;
  let heights: Heights = evenHeights(0, lineHeight);
  /** What the heights are for. */
  let base: { lines: readonly string[]; wrap: boolean; height: number; columns: number } | undefined;
  /** The first line on the screen, and how far its start is above the edge. */
  let anchor = { line: 1, offset: 0 };
  let position = 0;
  let target: { first: number; last: number; light: boolean } | undefined;

  const count = (): number => content.lines.length;
  const rowOf = (line: number): HTMLElement | null =>
    list.querySelector<HTMLElement>(`[data-nd-line="${String(line)}"]`);

  /** New heights, if the lines, the font or the width of a line that wraps are new. */
  const measure = (): void => {
    const size = probe.getBoundingClientRect();
    // The styles can come later. Without a height, no line would have a place.
    const [width, height] = [size.width || lineHeight / 2, size.height || lineHeight];
    const { lines, wrap } = content;
    let columns = 0;
    const text = wrap ? partOf(list.querySelector('[data-nd-line]')) : null;
    if (text) {
      const { paddingLeft, paddingRight } = getComputedStyle(text);
      const room = text.clientWidth - Number.parseFloat(paddingLeft) - Number.parseFloat(paddingRight);
      columns = Math.max(1, Math.floor(room / width + 0.01));
    }
    if (base?.lines === lines && base.wrap === wrap && base.height === height && base.columns === columns)
      return;
    base = { lines, wrap, height, columns };
    if (!text) heights = evenHeights(lines.length, height);
    else if (content.whole) heights = realHeights(text.getBoundingClientRect().width, columns, height);
    else heights = estimate(columns, height);
    // The longest line gives the room to the side, also while it is not in the page.
    let widest = 0;
    if (!wrap)
      for (const line of lines)
        // Only a line that can be the longest one needs a look at its letters.
        if (line.length * 4 > widest) widest = Math.max(widest, Math.min(longestLine, cellsOf(line)));
    list.style.setProperty('--nd-code-view-cells', String(widest));
  };

  /**
   * The real heights of lines that wrap. Only a line that is wider than the view can have more than one row, so a hidden
   * element measures only these. It takes about 0.02 ms for each, which is too much for a very long file.
   */
  const realHeights = (width: number, columns: number, height: number): Heights => {
    const { lines } = content;
    const long: number[] = [];
    for (const [at, text] of lines.entries()) {
      const cells = cellsOf(text);
      if (cells > columns + indent || cells !== text.length) long.push(at + 1);
    }
    const ruler = document.createElement('div');
    ruler.className = 'nd-code-view-ruler nd';
    ruler.style.inlineSize = `${String(width)}px`;
    for (const line of long) {
      const text = document.createElement('div');
      text.className = 'nd-code-view-text nd';
      text.append(...[textParts(textOf(lines, line).slice(0, longestLine))].flat());
      ruler.append(text);
    }
    view.append(ruler);
    const rows = Array.from(ruler.children, (text) => text.getBoundingClientRect().height);
    ruler.remove();
    const real = new Map(long.map((line, at) => [line, Math.max(height, rows[at] ?? 0)]));
    return ownHeights(lines.length, (line) => real.get(line) ?? height);
  };
  const estimate = (columns: number, height: number): Heights =>
    ownHeights(
      count(),
      (line) =>
        height * rowsOf(Math.min(longestLine, cellsOf(content.lines[line - 1] ?? '')), columns, indent),
    );

  /** Where the view must be: at the lines that it goes to, or at the line that was there. */
  const wanted = (): number => {
    if (!target) return heights.top(anchor.line) + anchor.offset;
    const top = heights.top(target.first);
    const height = heights.top(target.last + 1) - top;
    const room = view.clientHeight - height;
    // In the middle, or with two lines above them
    return top - (room > 0 ? room / 2 : (base?.height ?? lineHeight) * 2);
  };

  const scrollTo = (top: number): void => {
    // Not for a rounding of the browser: it would move a little each time.
    if (Math.abs(view.scrollTop - top) >= 1) view.scrollTop = top;
    position = view.scrollTop;
  };
  const read = (): void => {
    const line = heights.at(position);
    anchor = { line, offset: position - heights.top(line) };
  };

  const next = (): Shown => {
    const height = view.clientHeight;
    const first = heights.at(position);
    const last = heights.at(position + height);
    // One screen more on both sides, because the browser scrolls before a script knows it.
    const more = Math.max(step * 2, last - first);
    return {
      first: Math.max(1, Math.floor((first - more) / step) * step + 1),
      last: Math.min(count(), Math.ceil((last + more) / step) * step),
      kept: [],
    };
  };
  let near: readonly [number, number] = [1, 0];
  /**
   * The browser skips a group that is far away, and would give it the height that it had before a new width. So a far group
   * has the height of the data, and a near one its own height. If that is different, the data is wrong. True if it was.
   */
  const fitGroups = (): boolean => {
    let wrong = false;
    for (const [at, group] of [...list.children].entries()) {
      if (!(group instanceof HTMLElement)) continue;
      const first = at * groupSize + 1;
      const last = Math.min(count(), first + groupSize - 1);
      const height = heights.top(last + 1) - heights.top(first);
      const isNear = last >= near[0] && first <= near[1];
      const wish = isNear ? '' : `${String(height)}px`;
      if (group.style.blockSize !== wish) group.style.blockSize = wish;
      // The browser can still skip it a little later, and then it would have no height of its own.
      group.style.setProperty('content-visibility', isNear ? 'visible' : '');
      if (!isNear || Math.abs(group.getBoundingClientRect().height - height) < 0.5) continue;
      for (const [place, row] of [...group.children].entries())
        if (heights.set(first + place, row.getBoundingClientRect().height)) wrong = true;
    }
    return wrong;
  };
  /** True if React must draw other lines. */
  const isNew = (wish: Shown): boolean => {
    if (!content.whole) return wish.first !== shown.first || wish.last !== shown.last;
    const same = near[0] === wish.first && near[1] === wish.last;
    near = [wish.first, wish.last];
    if (!same) host.onNear();
    // Without `wrap`, each line has the same height, and the CSS knows it.
    if (content.wrap && fitGroups()) scrollTo(wanted());
    return false;
  };
  const withKept = (wish: Shown): Shown => {
    const selection = document.getSelection();
    if (!selection || selection.isCollapsed) return wish;
    const ends = [selection.anchorNode, selection.focusNode].flatMap((node) => lineOf(node) ?? []);
    const kept = [...new Set(ends)].filter((line) => line < wish.first || line > wish.last);
    return { ...wish, kept: kept.toSorted((a, b) => a - b) };
  };
  const lineOf = (node: Node | null): number | undefined => {
    if (!node || !list.contains(node)) return undefined;
    const row = (node instanceof Element ? node : node.parentElement)?.closest('[data-nd-line]');
    return row ? Number(row.getAttribute('data-nd-line')) : undefined;
  };

  /** While the view does not show, a browser can forget its position. Then the last one is right. */
  let away = false;
  /** Somebody else scrolled, for example the application, and the event did not come yet. */
  const readPosition = (): void => {
    const now = view.scrollTop;
    // While the heights are not right for a moment, the browser itself moves to the end.
    const moved = now < position && now + view.clientHeight >= view.scrollHeight - 1;
    if (!away && !moved && Math.abs(now - position) >= 1) {
      position = now;
      target = undefined;
      read();
    }
    away = false;
  };

  /** Brings the page and the data together. A step can draw other lines, and then `update` calls it again. */
  const arrange = (): void => {
    if (view.clientHeight === 0) {
      away = true;
      return;
    }
    if (count() === 0) return;
    readPosition();
    measure();
    if (content.wrap && !content.whole)
      for (const row of list.children) {
        const line = row.getAttribute('data-nd-line');
        if (line) heights.set(Number(line), row.getBoundingClientRect().height);
      }
    let start = 1;
    for (const element of content.whole ? [] : list.children) {
      const line = element.getAttribute('data-nd-line');
      if (line) start = Number(line) + 1;
      else {
        const after = element.nextElementSibling?.getAttribute('data-nd-line');
        const height = heights.top(after ? Number(after) : count() + 1) - heights.top(start);
        element.setAttribute('height', String(height));
      }
    }
    scrollTo(wanted());
    const wish = next();
    if (isNew(wish)) {
      host.show(withKept(wish));
      return;
    }
    if (target) {
      const { first, last, light } = target;
      // The browser rounds the height of a very high place, so the line itself has the last word.
      const row = rowOf(first);
      if (row) {
        const top = row.getBoundingClientRect().top - view.getBoundingClientRect().top - view.clientTop;
        const by = top - (heights.top(first) - position);
        if (Math.abs(by) >= 1) scrollTo(position + by);
      }
      target = undefined;
      if (light) {
        view.scrollLeft = 0;
        for (let line = Math.max(first, shown.first); line <= Math.min(last, shown.last); line++)
          flash(rowOf(line));
      }
    }
    read();
  };

  const onScroll = (): void => {
    // A part that does not show has no position.
    if (away || view.clientHeight === 0 || Math.abs(view.scrollTop - position) < 1) return;
    position = view.scrollTop;
    target = undefined;
    read();
    const wish = next();
    if (isNew(wish)) host.show(withKept(wish));
  };
  view.addEventListener('scroll', onScroll, { passive: true });

  let size = '';
  const watch = new ResizeObserver(() => {
    const { width, height } = probe.getBoundingClientRect();
    const now = [view.clientWidth, view.clientHeight, width, height].join(' ');
    if (now === size) return;
    size = now;
    arrange();
  });
  watch.observe(view);
  // The font can come later.
  watch.observe(probe);

  const goTo = (first: number, last: number, light: boolean): void => {
    readPosition();
    target = { first, last, light };
    arrange();
  };
  const isShown = (first: number, last: number): boolean => {
    const height = base?.height ?? lineHeight;
    return (
      heights.top(first) >= view.scrollTop - 1 &&
      heights.top(last) + height <= view.scrollTop + view.clientHeight + 1
    );
  };

  return {
    update: (now, drawn) => {
      content = now;
      shown = drawn;
      if (anchor.line > count()) anchor = { line: Math.max(1, count()), offset: 0 };
      arrange();
    },
    goTo,
    isShown,
    near: () => (content.whole ? near : [1, count()]),
    reveal: (line) => {
      if (!isShown(line, line)) goTo(line, line, false);
    },
    revealPart: (range) => {
      if (!range) return;
      const part = range.getBoundingClientRect();
      const box = view.getBoundingClientRect();
      const text = partOf(list.querySelector('[data-nd-line]'));
      // The numbers lie above the start of the code.
      const side = text?.previousElementSibling?.getBoundingClientRect().width ?? 0;
      const [left, right] = [box.left + side, box.left + view.clientWidth];
      if (part.left >= left && part.right <= right) return;
      view.scrollLeft += part.left - (left + Math.max(0, (right - left - part.width) / 2));
    },
    firstLine: () => {
      const line = heights.at(view.scrollTop);
      return heights.top(line) >= view.scrollTop - 1 ? line : Math.min(count(), line + 1);
    },
    selectAll: () => {
      const last = count();
      host.show({ ...shown, kept: [1, last].filter((line) => line < shown.first || line > shown.last) });
      const [from, to] = [partOf(rowOf(1)), partOf(rowOf(last))];
      if (from && to) document.getSelection()?.setBaseAndExtent(from, 0, to, to.childNodes.length);
    },
    end: () => {
      view.removeEventListener('scroll', onScroll);
      watch.disconnect();
    },
  };
}

// --- From the page to the data ---

/** A place in the text of a line. */
export interface CodePoint {
  line: number;
  letter: number;
}

function pointAt(list: Element, node: Node, offset: number): CodePoint | undefined {
  const element = node instanceof Element ? node : node.parentElement;
  const row = element?.closest('[data-nd-line]');
  const text = row?.querySelector('[data-nd-text]');
  if (!row || !text || !list.contains(row)) return undefined;
  const line = Number(row.getAttribute('data-nd-line'));
  const range = document.createRange();
  range.selectNodeContents(text);
  const side = range.comparePoint(node, offset);
  if (side < 0) return { line, letter: 0 };
  if (side === 0) range.setEnd(node, offset);
  const letter = range.toString().length;
  // The end of a line that is cut is the end of the complete line.
  return { line, letter: letter >= longestLine ? Infinity : letter };
}

/** The selected text, also of the lines that are not in the page. Nothing if an end is outside of the lines. */
export function selectedText(list: Element, lines: readonly string[]): string | undefined {
  const selection = document.getSelection();
  if (!selection?.anchorNode || !selection.focusNode || selection.isCollapsed) return undefined;
  const a = pointAt(list, selection.anchorNode, selection.anchorOffset);
  const b = pointAt(list, selection.focusNode, selection.focusOffset);
  if (!a || !b) return undefined;
  const [from, to] = a.line < b.line || (a.line === b.line && a.letter <= b.letter) ? [a, b] : [b, a];
  const first = textOf(lines, from.line);
  if (from.line === to.line) return first.slice(from.letter, to.letter);
  const all = [first.slice(from.letter)];
  for (let line = from.line + 1; line < to.line; line++) all.push(textOf(lines, line));
  all.push(textOf(lines, to.line).slice(0, to.letter));
  return all.join('\n');
}

/** A part of the text of a line that is in the page. */
export function rangeIn(row: Element | null | undefined, from: number, to: number): Range | undefined {
  const text = row?.querySelector('[data-nd-text]');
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
