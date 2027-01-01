import type { RefObject } from 'react';
import { useEffect, useRef, useState } from 'react';
import { askTogether } from './ask-together.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

/** Where a text ends after some of its lines, in pixels from its start. */
interface Cut {
  height: number;
  /** There is more below it. */
  isLong: boolean;
}

/** The height of a line for each pixel of its letters, if the page does not say it. */
const usualLine = 1.2;

const lineOf = (element: Element): number => {
  const { fontSize, lineHeight } = getComputedStyle(element);
  return Number.parseFloat(lineHeight) || Number.parseFloat(fontSize) * usualLine;
};

/**
 * Looks at the real lines of the text, also over the borders of its blocks: a title is higher than a normal line, and there is
 * a space between two paragraphs.
 */
function cutAfter(text: HTMLElement, lines: number): Cut {
  const end = text.querySelector(':scope > .nd-more-end');
  const box = text.getBoundingClientRect();
  // A window that opens can be smaller for a moment.
  const scale = text.offsetWidth > 0 && box.width > 0 ? box.width / text.offsetWidth : 1;
  const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let line = 0;
  let count = 0;
  /** The end of the line that the walk is in. */
  let bottom = Number.NEGATIVE_INFINITY;
  let height = 0;
  let isLong = false;
  for (let node = walker.nextNode(); node && !isLong; node = walker.nextNode()) {
    if (!/\S/.test(node.nodeValue ?? '') || end?.contains(node)) continue;
    line ||= lineOf(node.parentElement ?? text);
    range.selectNodeContents(node);
    for (const rect of range.getClientRects()) {
      if (rect.width === 0 || rect.height === 0) continue;
      // A small or a high letter stands in the same line.
      if ((rect.top + rect.bottom) / 2 > bottom) count += 1;
      if (count > lines) {
        isLong = true;
        break;
      }
      bottom = Math.max(bottom, rect.bottom);
      // The letters are lower than their line.
      const space = Math.max((line - rect.height / scale) / 2, 0);
      if (count === lines) height = (bottom - box.top) / scale + space;
    }
  }
  line ||= lineOf(text);
  const room = lines * line;
  // There are less lines, or something high stands between them, for example a picture.
  if (height === 0 || height > room * 2) height = room;
  const last = end ? end.previousElementSibling : text.lastElementChild;
  // `display: contents` has no box.
  const block = last && last.getClientRects().length === 0 ? last.lastElementChild : last;
  const all = block ? (block.getBoundingClientRect().bottom - box.top) / scale : 0;
  return { height: Math.ceil(height), isLong: isLong || all > height + line / 2 };
}

/** The content of a box. */
const textOf = (box: HTMLElement | null): HTMLElement | undefined =>
  box?.firstElementChild instanceof HTMLElement ? box.firstElementChild : undefined;

/**
 * Shows the full text for a measure, and gives what cuts it again.
 *
 * TRAP: some browsers give a cut text the height of its cut, and WebKit also puts all that it hides on the last line that shows.
 * So each measure is one of the full text. With the cut text, it would be short, and then long again, without end.
 */
function showAll(box: HTMLElement): () => void {
  box.dataset['measure'] = '';
  return () => delete box.dataset['measure'];
}

/** Says if a part of the text comes after these lines, also before the first measure of the box. */
export function isBelowLines(box: HTMLElement, lines: number, part: Element | Range): boolean {
  const text = textOf(box);
  if (!text) return false;
  const back = showAll(box);
  const { height, isLong } = cutAfter(text, lines);
  const isBelow =
    isLong && part.getBoundingClientRect().bottom - text.getBoundingClientRect().top > height + 2;
  back();
  return isBelow;
}

/** Says if a text has more lines than these. Undefined before the first measure. */
export function useLineCut(
  box: RefObject<HTMLElement | null>,
  lines: number | undefined,
  content: unknown,
): boolean | undefined {
  const [isLong, setLong] = useState<boolean>();
  const measured = useRef({ width: -1, isLong: false });
  const [measure] = useState(() => (wanted: number): void => {
    const element = box.current;
    const text = textOf(element);
    if (!element || !text) return;
    askTogether(
      () => {
        // A part that nobody draws has no lines. The observer says when it shows.
        if (!element.isConnected || element.offsetWidth === 0) return undefined;
        const next = cutAfter(text, wanted);
        measured.current = { width: element.offsetWidth, isLong: next.isLong };
        return () => {
          element.style.setProperty('--nd-more', `${String(next.height)}px`);
          element.style.setProperty('--nd-more-lines', String(wanted));
          setLong(next.isLong);
        };
      },
      () => showAll(element),
    );
  });
  const asked = useRef<{ lines: number; content: unknown }>(undefined);
  useLayoutEffect(() => {
    const { current } = asked;
    // A kept page that comes back has the same text. The observer says if its width is a different one.
    if (lines === undefined || (current?.lines === lines && current.content === content)) return;
    asked.current = { lines, content };
    measure(lines);
  }, [measure, lines, content]);
  useEffect(() => {
    const element = box.current;
    const text = textOf(element);
    if (lines === undefined || !element || !text) return undefined;
    let isFirst = true;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      const { width, isLong: wasLong } = measured.current;
      // The first message is about the text that is measured already, and the height of a cut text says nothing.
      const isKnown = element.offsetWidth === width && (isFirst || wasLong);
      isFirst = false;
      cancelAnimationFrame(frame);
      // A new height in this step would be one more message in the same picture, and the browser calls that a fault.
      if (!isKnown) frame = requestAnimationFrame(() => measure(lines));
    });
    observer.observe(text);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [box, lines, measure]);
  return isLong;
}
