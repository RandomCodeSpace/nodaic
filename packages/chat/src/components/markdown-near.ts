import { useLayoutEffect } from '@nodaic/ui/internal';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import type { MarkdownBlock } from './markdown-cut.ts';
import { guess } from './markdown-guess.ts';

// A long text draws only the blocks near the view. Two empty boxes have the height of all others.

/** A text with this many blocks draws all of them. */
export const mostBlocks = 60;
/** What the server draws of a longer text, and the browser first */
const firstBlocks = 30;

interface Range {
  from: number;
  /** `Infinity` for a text whose end is near the view, so that a new block is there at once. */
  to: number;
}

interface Near extends Range {
  above: RefObject<HTMLDivElement | null>;
  below: RefObject<HTMLDivElement | null>;
  /** Draws all blocks at once, for example before a print. */
  showAll: () => void;
}

function scrollerOf(element: Element): Element | null {
  for (let at = element.parentElement; at && at !== document.body; at = at.parentElement)
    if (/auto|scroll|overlay/.test(getComputedStyle(at).overflowY)) return at;
  return null;
}

/** A person selects or uses something in the text. Then nothing goes away. */
function isUsed(root: Element): boolean {
  const selection = document.getSelection();
  return (
    (root !== document.activeElement && root.contains(document.activeElement)) ||
    (selection !== null && !selection.isCollapsed && selection.containsNode(root, true))
  );
}

/** The guess for each block of a text. A text that grows needs all of them for each piece. */
function guesses(): (block: MarkdownBlock, width: number) => number {
  let last = 0;
  let known = new WeakMap<MarkdownBlock, number>();
  return (block, width) => {
    if (width !== last) known = new WeakMap();
    last = width;
    const height = known.get(block) ?? guess(block, width);
    known.set(block, height);
    return height;
  };
}

/** Which blocks of a text are near the view. */
export function useNear(root: RefObject<HTMLElement | null>, blocks: readonly MarkdownBlock[]): Near {
  const above = useRef<HTMLDivElement>(null);
  const below = useRef<HTMLDivElement>(null);
  const isLong = blocks.length > mostBlocks;
  const [range, setRange] = useState<Range>({ from: 0, to: firstBlocks });
  /** The real heights of the blocks that were on the page */
  const heights = useRef(new WeakMap<MarkdownBlock, number>());
  const [guessed] = useState(guesses);
  /** A block that is there before and after a change, and its place. It must not move. */
  const anchor = useRef<{ element: Element; top: number } | undefined>(undefined);
  const newest = useRef({ blocks, range });
  const update = useRef((): void => undefined);
  const watcher = useRef<IntersectionObserver>(undefined);

  useLayoutEffect(() => {
    newest.current = { blocks, range };
    const box = root.current;
    if (!isLong || !box || !above.current || !below.current) return;
    const width = box.clientWidth;
    const heightOf = (block: MarkdownBlock): number => heights.current.get(block) ?? guessed(block, width);
    const sum = (part: readonly MarkdownBlock[]): number => part.reduce((all, one) => all + heightOf(one), 0);
    above.current.style.blockSize = `${String(sum(blocks.slice(0, range.from)))}px`;
    below.current.style.blockSize = `${String(sum(blocks.slice(range.to)))}px`;
    const kept = anchor.current;
    anchor.current = undefined;
    if (!kept?.element.isConnected) return;
    const moved = kept.element.getBoundingClientRect().top - kept.top;
    if (Math.abs(moved) >= 1)
      (scrollerOf(box) ?? document.scrollingElement)?.scrollBy({ top: moved, behavior: 'instant' });
  }, [root, blocks, range, isLong, guessed]);

  useEffect(() => {
    const box = root.current;
    const start = above.current;
    const end = below.current;
    if (!isLong || !box || !start || !end) return undefined;
    const scroller = scrollerOf(box);
    update.current = () => {
      const now = newest.current;
      const shown = [...box.children].slice(1, -1);
      const places = shown.map((one) => one.getBoundingClientRect().top);
      places.push(end.getBoundingClientRect().top);
      for (const [at, block] of now.blocks.slice(now.range.from, now.range.to).entries())
        heights.current.set(block, (places[at + 1] ?? 0) - (places[at] ?? 0));
      const view = scroller?.getBoundingClientRect() ?? { top: 0, height: window.innerHeight };
      const top = view.top - view.height;
      const bottom = view.top + view.height * 2;
      const width = box.clientWidth;
      let at = start.getBoundingClientRect().top;
      let from = 0;
      let to = now.blocks.length;
      for (const [index, block] of now.blocks.entries()) {
        const next = at + (heights.current.get(block) ?? guessed(block, width));
        if (next < top) from = index + 1;
        if (at > bottom) {
          to = index;
          break;
        }
        at = next;
      }
      from = Math.min(from, now.blocks.length - 1);
      if (to === now.blocks.length) to = Infinity;
      if (isUsed(box)) {
        from = Math.min(from, now.range.from);
        to = Math.max(to, now.range.to);
      }
      if (from === now.range.from && to === now.range.to) return;
      const place = shown.findIndex((_, index) => {
        const block = now.range.from + index;
        return block >= from && block < to && (places[index + 1] ?? 0) > view.top;
      });
      const element = shown[place];
      anchor.current = element && { element, top: places[place] ?? 0 };
      flushSync(() => setRange({ from, to }));
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) update.current();
      },
      { root: scroller, rootMargin: '50% 0px' },
    );
    watcher.current = observer;
    observer.observe(start);
    observer.observe(end);
    const print = (): void => flushSync(() => setRange({ from: 0, to: Infinity }));
    window.addEventListener('beforeprint', print);
    return () => {
      watcher.current = undefined;
      observer.disconnect();
      window.removeEventListener('beforeprint', print);
    };
  }, [root, isLong, guessed]);

  // The real heights can be different from the guess, and then an empty box is still in the view. The observer tells only a
  // change, so it starts again and tells what is there now.
  useEffect(() => {
    for (const box of [above.current, below.current]) {
      if (!box || !watcher.current) continue;
      watcher.current.unobserve(box);
      watcher.current.observe(box);
    }
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- a new range is the reason to start again
  }, [range]);

  const all = { from: 0, to: Infinity };
  return {
    ...(isLong ? range : all),
    above,
    below,
    showAll: () => flushSync(() => setRange(all)),
  };
}
