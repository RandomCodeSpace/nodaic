'use client';

import { useCallback, useEffect, useRef, type ReactElement, type ReactNode, type RefObject } from 'react';
import { canGoBack, dropMark, movesOf, onStep } from './own-entry.ts';
import { closeNativePopup } from './native-popup.ts';
import { BackContext, type Hold } from './popup.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

/*
 * Each open popup has one entry in the history of the browser, with the same address. Back leaves this entry, and the
 * popup closes. If the popup closes in a different way, its entry goes too.
 *
 * The router of an application must see nothing of this. So an entry has the state of the router too, the calls go past
 * the functions that a router puts in their place, and the events of these entries end here.
 */

const name = 'ndPopups';

/** The state of an entry of ours. */
interface Mark {
  /** How many entries of ours are here, this one included. */
  depth: number;
  /** A router can copy the state to a different page. There it means nothing. */
  href: string;
  scroll: ScrollRestoration;
}

interface Layer {
  close: () => void;
  /** The `always` of its provider, or null for a part that is always in the row. */
  always: RefObject<boolean> | null;
  /** It has an entry. The others keep their place in the row, because `always` can change while they are open. */
  counts: boolean;
}

/** All open popups. The newest is the last. */
const layers: Layer[] = [];
/** Those with an entry */
let open: Layer[] = [];
let planned = false;
/** How the page brings back its place, while an entry of ours turns this off. */
let held: ScrollRestoration | undefined;
/** The page before the popups. */
let page = { href: '', index: 0 };

function markOf(): Mark | undefined {
  const state: unknown = history.state;
  if (!(state instanceof Object) || !(name in state)) return undefined;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only this file writes it
  const mark = state[name] as Mark;
  return mark.href === location.href ? mark : undefined;
}

/** The place in the history, if the browser says it. */
function indexNow(): number {
  return window.navigation?.currentEntry?.index ?? 0;
}

const moves = movesOf({
  name,
  depth: () => markOf()?.depth ?? 0,
  wanted: () => open.length,
  settle,
});

/** Makes the number of our entries equal to the number of open popups. */
function settle(): void {
  planned = false;
  if (moves.isOn()) return;
  let mark = markOf();
  const scroll = mark?.scroll ?? held ?? history.scrollRestoration;
  if (mark && mark.depth > open.length && !canGoBack()) {
    held = scroll;
    dropMark(name);
    mark = undefined;
  }
  const have = mark?.depth ?? 0;
  page = { href: location.href, index: indexNow() };
  if (have > 0) held = scroll;
  if (open.length < have) moves.go(open.length - have, open.length);
  else if (open.length > have) {
    // The page does not move when the browser comes back to it.
    held = scroll;
    history.scrollRestoration = 'manual';
    for (let depth = have + 1; depth <= open.length; depth++) {
      const own: Mark = { depth, href: location.href, scroll };
      const state: unknown = Object.assign({}, history.state, { [name]: own });
      History.prototype.pushState.call(history, state, '');
    }
    page.index = indexNow();
  } else if (have === 0 && held) {
    history.scrollRestoration = held;
    held = undefined;
  }
}

/** After all changes of this moment: a menu that closes and opens a dialog changes nothing here. */
function plan(): void {
  if (planned) return;
  planned = true;
  setTimeout(settle);
}

function move(event: PopStateEvent): void {
  if (moves.hear(event)) return;
  const mark = markOf();
  const have = mark?.depth ?? 0;
  if (have > open.length) {
    // An entry of a popup that closed together with a move to a new page. There is nothing to see in it.
    const forward = indexNow() > page.index && window.navigation?.canGoForward;
    page.index = indexNow();
    if (mark) held = mark.scroll;
    if (forward) history.go(1);
    else moves.go(open.length - have, open.length);
  } else if (have < open.length) {
    const same = location.href === page.href;
    // A link to a place in the same page also comes here.
    if (!same && event.state === null && withoutHash(location.href) === withoutHash(page.href)) return;
    if (same) event.stopImmediatePropagation();
    // A list of the browser is newer than all of them. It has no entry of its own.
    if (!closeNativePopup()) for (const { close } of open.slice(have).toReversed()) close();
    // The application can refuse it. Then the popup needs its entry again.
    plan();
  }
}

function withoutHash(href: string): string {
  return href.replace(/#.*/, '');
}

/** The next page of a different document must find the place where the user was. */
function leave(): void {
  if (held) history.scrollRestoration = held;
}

let listens = false;
function listen(): void {
  if (listens) return;
  listens = true;
  onStep(move);
  window.addEventListener('pagehide', leave);
}

/** Finds the popups that have an entry now. */
function count(): void {
  open = layers.filter((layer) => layer.counts);
  plan();
}

function needsEntry(always: boolean): boolean {
  return always || matchMedia('(hover: none) and (pointer: coarse)').matches;
}

export interface BackProviderProps {
  /**
   * Also with a mouse. Normally, only a device without one has it, because a popup takes away the pages for Forward. It can
   * change at any time, also while a popup is open.
   */
  always?: boolean;
  children: ReactNode;
}

/**
 * Put it around the application one time. On a phone, Back then closes the open popup before it leaves the page. With two
 * open popups, it closes the newest one first.
 */
export function BackProvider({ always = false, children }: BackProviderProps): ReactElement {
  const latest = useRef(always);
  // Before the effects of the popups in it
  useLayoutEffect(() => {
    latest.current = always;
  });
  const take: Hold = useCallback((close, everywhere = false) => {
    const layer: Layer = {
      close,
      always: everywhere ? null : latest,
      counts: everywhere || needsEntry(latest.current),
    };
    layers.push(layer);
    count();
    return () => {
      layers.splice(layers.indexOf(layer), 1);
      count();
    };
  }, []);
  useEffect(() => {
    for (const layer of layers) if (layer.always === latest) layer.counts = needsEntry(always);
    count();
  }, [always]);
  useEffect(() => {
    listen();
    // The user loaded the page again while a popup was open.
    plan();
  }, []);
  return <BackContext.Provider value={take}>{children}</BackContext.Provider>;
}
