// One entry of the history for all sheets of the page. With one for each, a change from a document with a sheet to a
// different one would leave the entry of the first one behind.

import { useContext, useEffect, useRef } from 'react';
import { canGoBack, dropMark, keyOf, patience } from './own-entry.ts';
import { closeNativePopup } from './native-popup.ts';
import { BackContext } from './popup.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

type Close = { current: () => void };

const mark = 'ndSheet';
/** The open sheets. The last one is on top. */
const sheets: Close[] = [];
let waiting = false;
/** The entry goes away, but the browser needs a moment. */
let leaving = false;
/** Where a move goes that did not come in time. If it comes later, it closes nothing. */
let stray: string | undefined;
let late: ReturnType<typeof setTimeout> | undefined;
let listening = false;

function hasEntry(): boolean {
  const state: unknown = history.state;
  return state instanceof Object && mark in state;
}

function settle(): void {
  waiting = false;
  if (leaving) return;
  // A restored tab has only this entry. With its mark, a new sheet would get none, and Back would leave the page.
  if ((listening || sheets.length > 0) && hasEntry() && !canGoBack()) dropMark(mark);
  if (sheets.length > 0) {
    if (!listening) window.addEventListener('popstate', back);
    listening = true;
    if (!hasEntry()) history.pushState({ ...history.state, [mark]: true }, '');
  } else if (listening && hasEntry()) {
    // The sheet closed in a different way, so its entry must go too.
    leaving = true;
    late = setTimeout(giveUp, patience);
    history.back();
  } else if (listening && !stray) {
    window.removeEventListener('popstate', back);
    listening = false;
  }
}

/** Waits for the end of the change, because the next sheet can take the entry of the last one. */
function plan(): void {
  if (waiting) return;
  waiting = true;
  setTimeout(settle);
}

/** Never tries it again: if the first move is only late, two moves would leave the page. */
function giveUp(): void {
  leaving = false;
  if (hasEntry()) {
    stray = keyOf(-1);
    dropMark(mark);
  }
  settle();
}

function back(): void {
  clearTimeout(late);
  if (leaving) leaving = false;
  else if (stray && stray === keyOf(0)) stray = undefined;
  else if (!hasEntry() && !closeNativePopup()) sheets.at(-1)?.current();
  plan();
}

/**
 * While this is active, the Back button calls `close` and does not leave the page. Use it for a part of your application
 * that opens in the place of a different one. In a `BackProvider`, it stands in one row with the windows and menus, so that
 * the newest one closes first.
 */
export function useBackButton(active: boolean, close: () => void): void {
  const hold = useContext(BackContext);
  const latest = useRef(close);
  useLayoutEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    if (!active) return undefined;
    if (hold) return hold(() => latest.current(), true);
    sheets.push(latest);
    plan();
    return () => {
      sheets.splice(sheets.indexOf(latest), 1);
      plan();
    };
  }, [active, hold]);
}
