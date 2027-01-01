import { useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { oneOf } from './one-of.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

/** The heights in lines. The CSS has them in rem, and a line has 1.3125rem. */
const heights = { small: 12 / 1.3125, medium: 24 / 1.3125, large: 45 / 1.3125 };
/** A block that hides less lines than this shows all of them. */
const least = 6;
/** No place has less letters in a line than this. */
const narrowest = 16;

/** A height from JavaScript can be a text that does not exist. */
export const heightOf = (height: keyof typeof heights | undefined): keyof typeof heights | undefined =>
  height && oneOf(height, ['small', 'medium', 'large'], 'medium');

/** The lines of a text. A line break at the end is no line. */
export function linesIn(text: string): number {
  let count = 1;
  for (let at = text.indexOf('\n'); at !== -1 && at < text.length - 1; at = text.indexOf('\n', at + 1))
    count++;
  return count;
}

interface Content {
  /** All that is in the box, in lines: also the space above and below them. */
  lines: number;
  /** For a text that wraps, the lines can be more. */
  letters?: number | undefined;
}

/** What the blocks of one drawing want to know. The answer is a change, or nothing. */
let questions: (() => (() => void) | undefined)[] = [];

/** Asks after the complete drawing and before the picture. Each question alone would make the browser do a layout. */
function askTogether(question: () => (() => void) | undefined): void {
  questions.push(question);
  if (questions.length > 1) return;
  queueMicrotask(() => {
    const all = questions;
    questions = [];
    const changes = all.flatMap((ask) => ask() ?? []);
    if (changes.length > 0)
      flushSync(() => {
        for (const change of changes) change();
      });
  });
}

/**
 * Says if a block with a largest height is so long that it scrolls. If only some lines had no room, all of them show. The
 * lines are known before the first drawing, so the server decides the same. Only a text that wraps needs its real height.
 *
 * `sure`: it scrolls. `maybe`: it wraps, and nobody measured it yet or it is short enough.
 */
export function useCut(
  box: RefObject<HTMLElement | null>,
  height: keyof typeof heights | undefined,
  { lines, letters }: Content,
): 'sure' | 'maybe' | undefined {
  const [isLong, setLong] = useState(false);
  const most = height === undefined ? Infinity : heights[height] + least;
  const isSure = lines >= most;
  const canWrap = !isSure && letters !== undefined && lines + letters / narrowest >= most;
  const cut = isSure || (canWrap && isLong);

  useLayoutEffect(() => {
    const element = box.current;
    const content = element?.firstElementChild;
    if (!canWrap || !element || !content) return;
    askTogether(() => {
      if (!element.isConnected) return undefined;
      const line = Number.parseFloat(getComputedStyle(content).lineHeight);
      const next = element.scrollHeight >= most * line;
      return next === isLong ? undefined : () => setLong(next);
    });
  }, [box, canWrap, most, lines, letters, isLong]);

  const was = useRef(cut);
  useLayoutEffect(() => {
    const element = box.current;
    if (cut && !was.current && element && readsEnd(element))
      element.scrollTo({ top: element.scrollHeight, behavior: 'instant' });
    was.current = cut;
  }, [box, cut]);

  if (height === undefined) return undefined;
  return cut ? 'sure' : canWrap ? 'maybe' : undefined;
}

/**
 * The block became less high, so its last lines would be outside of it. The person reads them if the start of the block is
 * above the screen. At the end of the page, the browser moved the page down by the same distance, so they were there too.
 */
function readsEnd(element: Element): boolean {
  let view: Element = document.documentElement;
  for (let at = element.parentElement; at; at = at.parentElement)
    if (at !== document.body && /auto|scroll/.test(getComputedStyle(at).overflowY)) {
      view = at;
      break;
    }
  const edge = view === document.documentElement ? 0 : view.getBoundingClientRect().top;
  const isAtEnd = view.scrollTop > 0 && view.scrollTop + view.clientHeight >= view.scrollHeight - 2;
  return isAtEnd || element.getBoundingClientRect().top < edge;
}
