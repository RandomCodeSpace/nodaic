// The ends of a history that the application loads in pages. A page comes only for a reader who goes to its side, so two ends
// near the view do not push each other out, and a page that the application gave up does not come again by itself.
import { useLayoutEffect, type NearControl } from '@nodaic/ui/internal';
import { useEffect, useRef, type RefObject } from 'react';
import { newerKey, olderKey, type HistoryState, type Piece, type Side } from './talk-plan.ts';
import type { Reader } from './talk-place.ts';

/**
 * Why the list wants a page. `move`: the reader goes to this end with the wheel, a key, a finger or the bar. `press`: a button
 * of the list. `search`: a search needs all of it. `fill`: the list does not fill its place, and nobody did anything.
 */
export type HistoryReason = 'move' | 'press' | 'search' | 'fill';

/** An end of the history that is not complete. */
export interface History {
  /** `more`: there is more, and `onLoad` can load it. Without a history, the list is complete. */
  state: HistoryState;
  /** Why it did not load, for `failed`. Without it, general words say that it did not work. */
  error?: string | undefined;
  /** With `more`: a button at this end with these words, for example "Earlier messages". It loads the next page too. */
  words?: string | undefined;
  /**
   * The reader goes to this end and is near it, or looks for a text, or the list does not fill its place. Say `loading` at
   * once. If nothing changes, the list asks again when the reader goes on. After a return to the end, it asks for no earlier
   * page until the reader moves again, so you can give up the one that is on its way.
   */
  onLoad: (reason: HistoryReason) => void;
}

/** The end with the old messages. */
export interface OlderHistory extends History {
  /**
   * The Home key: load the first page of the history. The list goes to its start as soon as `older` is gone. Without it, the
   * key goes to the start of what is loaded.
   */
  onStart?: (() => void) | undefined;
}

export interface HistoryOptions {
  view: RefObject<HTMLElement | null>;
  reader: Reader;
  control: NearControl;
  older: OlderHistory | undefined;
  newer: History | undefined;
  onLatest: (() => void) | undefined;
  pieces: readonly Piece[];
  /** The pieces in the page. */
  first: number;
  end: number;
  /** A search needs all pages. */
  searches: boolean;
}

export interface HistoryLinks {
  /** A person wants the newest entry, which can be on a page that is not loaded. */
  toLatest: () => void;
}

const upKeys = new Set(['ArrowUp', 'PageUp', 'Home']);
const downKeys = new Set(['ArrowDown', 'PageDown', 'End']);

/** The end that this key goes to. */
function sideOf({ key, shiftKey, target }: KeyboardEvent): Side | undefined {
  if (target instanceof Element && target.closest('input, textarea, select, [contenteditable]'))
    return undefined;
  if (upKeys.has(key) || (key === ' ' && shiftKey)) return 'older';
  return downKeys.has(key) || key === ' ' ? 'newer' : undefined;
}

export function useHistory(options: HistoryOptions): HistoryLinks {
  const { view, reader, control, older, newer, pieces } = options;
  const latest = useRef(options);
  useLayoutEffect(() => {
    latest.current = options;
  });

  const look = (): void => {
    const now = latest.current;
    // The application loads the page of this place, and not the next one.
    if (reader.awaited || reader.goal) return;
    const { current: box } = now.view;
    /** All of it is in view, so nobody can scroll. */
    const isShort = (): boolean =>
      now.first === 0 &&
      now.end === now.pieces.length &&
      box !== null &&
      box.clientHeight > 0 &&
      box.scrollHeight <= box.clientHeight;
    for (const side of ['older', 'newer'] as const) {
      const history = now[side];
      if (history?.state !== 'more') {
        reader.answered(side);
        continue;
      }
      const isOlder = side === 'older';
      const key = isOlder ? olderKey : newerKey;
      const isLine = (piece: Piece): boolean => piece.key === key;
      const at = isOlder ? now.pieces.findIndex(isLine) : now.pieces.findLastIndex(isLine);
      const edge = now.pieces[isOlder ? at + 1 : at - 1]?.key ?? '';
      if (reader.isAsked(side, edge)) continue;
      const isNear = at >= now.first && at < now.end;
      const moves = isNear && reader.goesTo(side);
      if (!now.searches && !moves && !(isNear && isShort() && reader.fillsFrom(side))) continue;
      reader.ask(side, edge);
      history.onLoad(moves ? 'move' : now.searches ? 'search' : 'fill');
    }
  };
  const lookNow = useRef(look);
  useLayoutEffect(() => {
    lookNow.current = look;
  });
  // Each drawing can bring the line of an end near the view. Without one, this costs nothing.
  useEffect(() => lookNow.current());

  // The first or the last page came after a wish to go there.
  useLayoutEffect(() => {
    const { goal } = reader;
    if (!goal || latest.current[goal] || pieces.length === 0) return;
    reader.leave();
    // The jump draws, and React permits that only after this step. It is still before the picture.
    queueMicrotask(() => {
      if (goal === 'newer') control.toEnd();
      else control.goTo(pieces[0]?.key ?? '', { to: 'start' });
    });
  }, [reader, control, pieces, older, newer]);

  const hasMore = older !== undefined || newer !== undefined;
  useEffect(() => {
    const { current: box } = view;
    if (!box || !hasMore) return undefined;
    let lastTop = box.scrollTop;
    let lastY = 0;
    const go = (side: Side): void => {
      reader.go(side);
      lookNow.current();
    };
    const move = (side: Side): void => {
      reader.towards = side;
      reader.leave();
      go(side);
    };
    const wheel = ({ deltaY, ctrlKey }: WheelEvent): void => {
      if (deltaY !== 0 && !ctrlKey) move(deltaY < 0 ? 'older' : 'newer');
    };
    const press = (event: KeyboardEvent): void => {
      const side = event.defaultPrevented || event.altKey ? undefined : sideOf(event);
      if (!side) return;
      const { older: before, newer: after, onLatest } = latest.current;
      const jump =
        event.key === 'Home' ? before?.onStart : event.key === 'End' && after ? onLatest : undefined;
      if (!jump) {
        move(side);
        if (event.key === 'End' && !after) reader.rest();
        return;
      }
      event.preventDefault();
      reader.leaveFor(side);
      jump();
    };
    const pointer = ({ target }: PointerEvent): void => {
      reader.leave();
      // The bar belongs to the box itself, and it goes to both sides.
      reader.towards = target === box ? 'both' : undefined;
    };
    const touch = ({ touches }: TouchEvent): void => {
      lastY = touches[0]?.clientY ?? 0;
    };
    const drag = ({ touches }: TouchEvent): void => {
      const y = touches[0]?.clientY ?? lastY;
      if (y !== lastY) move(y > lastY ? 'older' : 'newer');
      lastY = y;
    };
    const scroll = (): void => {
      const top = box.scrollTop;
      const side = top < lastTop ? 'older' : 'newer';
      if (top !== lastTop && (reader.towards === side || reader.towards === 'both')) go(side);
      lastTop = top;
    };
    const passive = { passive: true };
    box.addEventListener('wheel', wheel, passive);
    box.addEventListener('keydown', press);
    box.addEventListener('pointerdown', pointer, passive);
    box.addEventListener('touchstart', touch, passive);
    box.addEventListener('touchmove', drag, passive);
    box.addEventListener('scroll', scroll, passive);
    return () => {
      box.removeEventListener('wheel', wheel);
      box.removeEventListener('keydown', press);
      box.removeEventListener('pointerdown', pointer);
      box.removeEventListener('touchstart', touch);
      box.removeEventListener('touchmove', drag);
      box.removeEventListener('scroll', scroll);
    };
  }, [view, reader, hasMore]);

  return {
    toLatest: () => {
      reader.leave();
      reader.rest();
      const { newer: after, onLatest } = latest.current;
      if (after && onLatest) {
        reader.leaveFor('newer');
        onLatest();
        return;
      }
      control.toEnd();
      if (!after) return;
      reader.go('newer');
      lookNow.current();
    },
  };
}
