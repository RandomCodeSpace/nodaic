'use client';

import { useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import {
  nearMemory,
  nearView,
  rangeAtStart,
  sameRange,
  usualSteps,
  type NearJump,
  type NearMemory,
  type NearPlace,
  type NearRange,
  type NearReader,
  type NearSteps,
  type NearView,
} from './near-view.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

export interface NearListOptions<Item> {
  items: readonly Item[];
  /** The same text for the same item in each new list. */
  keyOf: (item: Item) => string;
  /** The height that an item can have, for a width. A better guess gives a calmer bar. */
  guess: (item: Item, width: number) => number;
  /** Starts at the end, and follows it while the list grows. */
  follow?: boolean | undefined;
  /** More items come after the last one, and the application did not load them yet. Then the list does not follow its end. */
  isOpenEnd?: boolean | undefined;
  /** Where the list starts, for example at the place of the last visit. It counts only at the start. */
  start?: NearPlace | undefined;
  /** When and how much it draws. */
  steps?: Partial<NearSteps> | undefined;
  /** The real heights of the last visit. */
  memory?: NearMemory | undefined;
  /** An item that stays at an end of the list and never holds the place of the reader, for example the line of a load. */
  loose?: ((key: string) => boolean) | undefined;
  /** A list that stands at its start stays there when items come in above, if this is true. Else its first item stays. */
  staysAtStart?: boolean | undefined;
  /** The elements of the items, if they are not the children of the body. An element can have the ones after it in itself. */
  elements?: ((body: HTMLElement) => ArrayLike<Element>) | undefined;
  /** All items are in the page, and no engine runs: a short list in a text, which does not scroll itself. */
  whole?: boolean | undefined;
  /** The caller keeps an item in the page that has the focus or selected text, also far away from the view. */
  keepsUsed?: boolean | undefined;
  /** All items are in the page while the browser prints it. */
  prints?: boolean | undefined;
  /** Something covers so many pixels at the start of the view, for example a head that stays there. */
  edge?: ((item: Item) => number) | undefined;
  /** An item with the reader in it has a different height. It says how many pixels lower the same content is in it now. */
  shift?: ((reader: NearReader) => number) | undefined;
  /** What must stay in view when the view gets lower, for example the current row. */
  stays?: (() => Element | null) | undefined;
  /** The list gets other items. The page has them already, but `reader` says what the reader saw until now. */
  onReplace?: ((reader: () => NearReader) => void) | undefined;
  onAtEndChange?: ((atEnd: boolean) => void) | undefined;
  /** The list rests, and these items are in view. */
  onRest?: ((range: NearRange) => void) | undefined;
  /** The list goes away or gets hidden with its effects, also in the middle of a scroll. This is where the reader was. */
  onStop?: ((place: NearPlace, isAtStart: boolean) => void) | undefined;
}

export interface NearControl {
  toEnd: () => void;
  /** The last item has more content, but the list has the same items. Call it in a layout effect. */
  grew: () => void;
  goTo: (key: string, jump?: NearJump) => boolean;
  /** Goes back to the start if the reader left the list there. New items above can move it away. */
  backToStart: () => void;
  /** The reader left the list at its start. */
  isAtStart: () => boolean;
  place: () => NearPlace;
  /** The items in view, or nothing while the list moves. */
  inView: () => NearRange | undefined;
  /** Somebody sees the list. If it was hidden until now, it goes to the place of the reader first. */
  isShown: () => boolean;
}

export interface NearList<View extends HTMLElement, Body extends HTMLElement> {
  /** The box that scrolls. */
  view: RefObject<View | null>;
  /**
   * Its only child, with the items. Its margins at the start and the end belong to the engine. If its children have margins
   * too, give it `display: flow-root`.
   */
  body: RefObject<Body | null>;
  /** The items to draw. */
  range: NearRange;
  control: NearControl;
}

/** The engine, which starts after the first picture. */
class Link {
  engine: NearView | undefined;
  /** Where the reader was when the last engine stopped. */
  last: NearPlace | undefined;
  set(engine: NearView | undefined): void {
    this.engine = engine;
  }
  seen(): string | undefined {
    return this.engine?.seen();
  }
  isAtStart(): boolean {
    return this.engine?.isAtStart() ?? false;
  }
}

/** Until the list was in a page one time. The server has the same numbers. */
const unknown = { width: 720, view: 900 };

/**
 * The items of the first picture: what fills the view, and a little more. The heights are the real ones of the last visit or
 * guesses. So a new list draws one time, and the engine only corrects a wrong guess.
 */
function firstRange<Item>({
  items,
  keyOf,
  guess,
  follow = false,
  start,
  steps,
  memory,
  whole = false,
}: NearListOptions<Item>): NearRange {
  if (whole) return { first: 0, end: items.length };
  const width = memory?.width || unknown.width;
  const view = memory?.view || unknown.view;
  const more = view * (steps?.first ?? usualSteps.first);
  const heightAt = (index: number): number => {
    const item = items[index];
    return item === undefined ? 0 : (memory?.heights.get(keyOf(item)) ?? guess(item, width));
  };
  const at = start && !start.end ? items.findIndex((item) => keyOf(item) === start.key) : -1;
  const isAtEnd = follow && at < 0;
  let first = isAtEnd ? items.length : Math.max(at, 0);
  let end = first;
  let below = 0;
  const count = isAtEnd ? 0 : items.length;
  while (below < view + more && end < count) {
    below += heightAt(end);
    end += 1;
  }
  // At the end of a list, the items after the place do not fill the view.
  let above = Math.max(view - below, 0) + more;
  while (above > 0 && first > 0) {
    first -= 1;
    above -= heightAt(first);
  }
  return { first, end };
}

function keyAt<Item>(items: readonly Item[], index: number, keyOf: (item: Item) => string): string {
  const item = items[index];
  return item === undefined ? '' : keyOf(item);
}

/** A long list that has only the items near the view in the page. See `near-view.ts`. */
export function useNearView<
  Item,
  View extends HTMLElement = HTMLDivElement,
  Body extends HTMLElement = HTMLDivElement,
>(options: NearListOptions<Item>): NearList<View, Body> {
  const { items, keyOf, whole = false } = options;
  const view = useRef<View>(null);
  const body = useRef<Body>(null);
  const [link] = useState(() => new Link());
  const [state, setState] = useState(() => ({ items, range: firstRange(options) }));
  let { range } = state;
  if (state.items !== items) {
    range =
      state.items.length === 0 || options.whole
        ? firstRange({ ...options, start: undefined })
        : options.staysAtStart && link.isAtStart()
          ? rangeAtStart(state.range, state.items.length, items.length)
          : sameRange(state.range, state.items.map(keyOf), items.map(keyOf), link.seen());
    setState({ items, range });
  }

  const latest = useRef(options);
  /** The items of the last picture. */
  const drawn = useRef<readonly Item[]>(undefined);
  const lastRange = useRef<NearRange>(undefined);
  /** React changes the page now, so a new state comes before the picture without `flushSync`. */
  const inCommit = useRef(false);
  useLayoutEffect(() => {
    latest.current = options;
  });
  useLayoutEffect(() => {
    const [box, content] = [view.current, body.current];
    if (!box || !content) return undefined;
    if (whole) {
      // A long list got short: the room for the items that were not in the page goes away with the engine.
      for (const side of ['start', 'end']) content.style.removeProperty(`margin-block-${side}`);
      box.style.removeProperty('overflow-anchor');
      return undefined;
    }
    const now = (): NearListOptions<Item> => latest.current;
    const memory = now().memory ?? nearMemory();
    const tell = (place: NearPlace, isAtStart: boolean): void => {
      // A hidden list does not move.
      if (box.clientHeight > 0) memory.last = { by: link, place, isAtStart };
    };
    /** The place of the reader, if they went on in a different list with the same memory. */
    const elsewhere = (): NearPlace | undefined => {
      const { last } = memory;
      if (!last || last.by === link) return undefined;
      memory.last = { ...last, by: link };
      const { place, isAtStart } = last;
      if (place.end) return place;
      // At its start, a list has its new items in view.
      const at = isAtStart ? 0 : now().items.findIndex((item) => now().keyOf(item) === place.key);
      return at < 0 ? undefined : { ...place, key: keyAt(now().items, at, now().keyOf) };
    };
    const own = nearView(
      box,
      content,
      {
        count: () => now().items.length,
        key: (index) => keyAt(now().items, index, now().keyOf),
        guess: (index, width) => {
          const item = now().items[index];
          return item === undefined ? 0 : now().guess(item, width);
        },
        loose: (key) => now().loose?.(key) ?? false,
        isOpenEnd: () => now().isOpenEnd === true,
        staysAtStart: () => now().staysAtStart === true,
        elements: () => now().elements?.(content) ?? content.children,
        keepsUsed: () => now().keepsUsed === true,
        prints: now().prints,
        edge: (index) => {
          const item = now().items[index];
          return item === undefined ? 0 : (now().edge?.(item) ?? 0);
        },
        shift: (reader) => now().shift?.(reader) ?? 0,
        stays: () => now().stays?.() ?? null,
        replaced: (reader) => now().onReplace?.(reader),
        draw: (next, soon) => {
          const change = (): void => setState((last) => ({ ...last, range: next }));
          if (soon && !inCommit.current) flushSync(change);
          else change();
        },
        atEnd: (atEnd) => now().onAtEndChange?.(atEnd),
        rest: (seen) => {
          tell(own.place(), own.isAtStart());
          now().onRest?.(seen);
        },
        elsewhere,
      },
      memory,
      {
        follow: now().follow,
        start: (link.last && elsewhere()) ?? link.last ?? now().start,
        isBack: link.last !== undefined,
        steps: now().steps,
      },
    );
    link.set(own);
    drawn.current = undefined;
    return () => {
      // `Activity` of React hides a list and ends its effects. When it shows again, the reader is at the same place.
      const place = own.leave();
      if (place) {
        link.last = place;
        tell(place, own.isAtStart());
        now().onStop?.(place, own.isAtStart());
      }
      own.stop();
      link.set(undefined);
    };
  }, [link, whole]);
  useLayoutEffect(() => {
    if (drawn.current === items && lastRange.current === range) return;
    const changed = drawn.current !== items;
    drawn.current = items;
    lastRange.current = range;
    inCommit.current = true;
    link.engine?.drawn(range, changed);
    inCommit.current = false;
  });

  const [control] = useState<NearControl>(() => ({
    toEnd: () => link.engine?.toEnd(),
    grew: () => {
      inCommit.current = true;
      link.engine?.grew();
      inCommit.current = false;
    },
    goTo: (key, jump) => {
      const at = latest.current.items.findIndex((item) => latest.current.keyOf(item) === key);
      if (at >= 0) link.engine?.goTo(at, jump);
      return at >= 0;
    },
    backToStart: () => {
      if (link.isAtStart()) link.engine?.toStart();
    },
    isAtStart: () => link.isAtStart(),
    isShown: () => link.engine?.isShown() ?? true,
    place: () => link.engine?.place() ?? { end: true },
    inView: () => (link.engine ? link.engine.inView() : { first: 0, end: latest.current.items.length }),
  }));
  return { view, body, range, control };
}
