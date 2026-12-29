// One entry of the history for all sheets of the page. With one for each, a change from a document with a sheet to a
// different one would leave the entry of the first one behind.

import { useContext, useEffect, useRef } from 'react';
import { BackContext } from './popup.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

type Close = { current: () => void };

const mark = 'ndSheet';
/** The open sheets. The last one is on top. */
const sheets: Close[] = [];
let waiting = false;
/** The entry goes away, but the browser needs a moment. */
let leaving = false;
let listening = false;

function hasEntry(): boolean {
  const state: unknown = history.state;
  return state instanceof Object && mark in state;
}

function settle(): void {
  waiting = false;
  if (leaving) return;
  if (sheets.length > 0) {
    if (!listening) window.addEventListener('popstate', back);
    listening = true;
    if (!hasEntry()) history.pushState({ ...history.state, [mark]: true }, '');
  } else if (listening && hasEntry()) {
    // The sheet closed in a different way, so its entry must go too.
    leaving = true;
    history.back();
  } else {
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

function back(): void {
  if (leaving) leaving = false;
  else if (!hasEntry()) sheets.at(-1)?.current();
  plan();
}

/**
 * While this is active, the Back button closes the sheet. In a `BackProvider`, the sheet stands in one row with the
 * popups, so that a menu in it closes first. Without one, the sheets have an entry of their own.
 */
export function useBackButton(active: boolean, close: () => void): void {
  const hold = useContext(BackContext);
  const latest = useRef(close);
  useLayoutEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    if (!active) return undefined;
    const release = hold?.(() => latest.current());
    if (release) return release;
    sheets.push(latest);
    plan();
    return () => {
      sheets.splice(sheets.indexOf(latest), 1);
      plan();
    };
  }, [active, hold]);
}
