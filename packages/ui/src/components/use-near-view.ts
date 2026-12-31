'use client';

import { useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import {
  nearMemory,
  nearView,
  sameRange,
  type NearJump,
  type NearMemory,
  type NearPlace,
  type NearRange,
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
  /** Where the list starts, for example at the place of the last visit. It counts only at the start. */
  start?: NearPlace | undefined;
  /** When and how much it draws. */
  steps?: Partial<NearSteps> | undefined;
  /** The real heights of the last visit. */
  memory?: NearMemory | undefined;
  /** The number of items in the first picture. */
  firstItems?: number | undefined;
  /** An item that stays at an end of the list and never holds the place of the reader, for example the line of a load. */
  loose?: ((key: string) => boolean) | undefined;
  /** The elements of the items, if they are not the children of the body. */
  elements?: ((body: HTMLElement) => ArrayLike<Element>) | undefined;
  onAtEndChange?: ((atEnd: boolean) => void) | undefined;
  /** The list rests, and these items are in view. */
  onRest?: ((range: NearRange) => void) | undefined;
}

export interface NearControl {
  toEnd: () => void;
  goTo: (key: string, jump?: NearJump) => boolean;
  place: () => NearPlace;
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
  set(engine: NearView | undefined): void {
    this.engine = engine;
  }
  seen(): string | undefined {
    return this.engine?.seen();
  }
}

function firstRange(count: number, most: number, follow: boolean, at: number): NearRange {
  if (at >= 0) return { first: Math.max(at - 2, 0), end: Math.min(at + most, count) };
  return follow ? { first: Math.max(count - most, 0), end: count } : { first: 0, end: Math.min(most, count) };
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
  const { items, keyOf, follow = false, start, firstItems = 24 } = options;
  const view = useRef<View>(null);
  const body = useRef<Body>(null);
  const [link] = useState(() => new Link());
  const [state, setState] = useState(() => {
    const at = start && !start.end ? items.findIndex((item) => keyOf(item) === start.key) : -1;
    return { items, range: firstRange(items.length, firstItems, follow, at) };
  });
  let { range } = state;
  if (state.items !== items) {
    range =
      state.items.length === 0
        ? firstRange(items.length, firstItems, follow, -1)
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
    const now = (): NearListOptions<Item> => latest.current;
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
        elements: () => now().elements?.(content) ?? content.children,
        draw: (next, soon) => {
          const change = (): void => setState((last) => ({ ...last, range: next }));
          if (soon && !inCommit.current) flushSync(change);
          else change();
        },
        atEnd: (atEnd) => now().onAtEndChange?.(atEnd),
        rest: (seen) => now().onRest?.(seen),
      },
      now().memory ?? nearMemory(),
      { follow: now().follow, start: now().start, steps: now().steps },
    );
    link.set(own);
    drawn.current = undefined;
    return () => {
      own.stop();
      link.set(undefined);
    };
  }, [link]);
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
    goTo: (key, jump) => {
      const at = latest.current.items.findIndex((item) => latest.current.keyOf(item) === key);
      if (at >= 0) link.engine?.goTo(at, jump);
      return at >= 0;
    },
    place: () => link.engine?.place() ?? { end: true },
  }));
  return { view, body, range, control };
}
