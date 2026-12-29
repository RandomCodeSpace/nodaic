'use client';

import { useCallback, useEffect, type ReactElement, type ReactNode } from 'react';
import { BackContext, type Hold } from './popup.ts';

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

/** What closes the open popups. The newest is the last. */
const open: (() => void)[] = [];
let planned = false;
/** How the page brings back its place, while an entry of ours turns this off. */
let held: ScrollRestoration | undefined;
/** The depth that a move of ours goes to. The event at its end is not for the application. */
let goal: number | null = null;
let steps = 0;
let late: ReturnType<typeof setTimeout> | undefined;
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

function go(by: number, to: number): void {
  goal = to;
  steps = by;
  clearTimeout(late);
  // A browser can refuse a move, and then it says nothing.
  late = setTimeout(arrive, 1000);
  history.go(by);
}

function arrive(): void {
  clearTimeout(late);
  goal = null;
  settle();
}

/** Makes the number of our entries equal to the number of open popups. */
function settle(): void {
  planned = false;
  if (goal !== null) return;
  const mark = markOf();
  const have = mark?.depth ?? 0;
  const scroll = mark?.scroll ?? history.scrollRestoration;
  page = { href: location.href, index: indexNow() };
  if (have > 0) held = scroll;
  if (open.length < have) go(open.length - have, open.length);
  else if (open.length > have) {
    // The page does not move when the browser comes back to it.
    held = scroll;
    history.scrollRestoration = 'manual';
    for (let depth = have + 1; depth <= open.length; depth++) {
      const own: Mark = { depth, href: location.href, scroll };
      const state: unknown = history.state;
      History.prototype.pushState.call(history, { ...(state instanceof Object ? state : {}), [name]: own }, '');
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
  const mark = markOf();
  const have = mark?.depth ?? 0;
  if (goal !== null) {
    event.stopImmediatePropagation();
    // The application went to a new page in the same moment. Its entry is above ours, so go forward to it.
    if (have !== goal && steps < 0) {
      steps = 0;
      history.go(1);
    } else arrive();
    return;
  }
  if (have > open.length) {
    // An entry of a popup that closed together with a move to a new page. There is nothing to see in it.
    const forward = indexNow() > page.index && window.navigation?.canGoForward === true;
    page.index = indexNow();
    if (mark) held = mark.scroll;
    if (forward) history.go(1);
    else go(open.length - have, open.length);
  } else if (have < open.length) {
    const same = location.href === page.href;
    // A link to a place in the same page also comes here.
    if (!same && event.state === null && withoutHash(location.href) === withoutHash(page.href)) return;
    if (same) event.stopImmediatePropagation();
    for (const close of open.slice(have).toReversed()) close();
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
  // In the capture phase, it comes before the router of the application.
  window.addEventListener('popstate', move, true);
  window.addEventListener('pagehide', leave);
}

function hold(close: () => void): () => void {
  open.push(close);
  plan();
  return () => {
    open.splice(open.indexOf(close), 1);
    plan();
  };
}

const nothing = (): void => undefined;

export interface BackProviderProps {
  /** Also with a mouse. Normally, only a device without one has it, because a popup takes away the pages for Forward. */
  always?: boolean;
  children: ReactNode;
}

/**
 * Put it around the application one time. On a phone, Back then closes the open popup before it leaves the page. With two
 * open popups, it closes the newest one first.
 */
export function BackProvider({ always = false, children }: BackProviderProps): ReactElement {
  const take: Hold = useCallback(
    (close) => (always || matchMedia('(hover: none) and (pointer: coarse)').matches ? hold(close) : nothing),
    [always],
  );
  useEffect(() => {
    listen();
    // The user loaded the page again while a popup was open.
    plan();
  }, []);
  return <BackContext.Provider value={take}>{children}</BackContext.Provider>;
}
