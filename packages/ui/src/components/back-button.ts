// One entry of the history for all sheets of the page. With one for each, a change from a document with a sheet to a
// different one would leave the entry of the first one behind.

import { useContext, useEffect, useRef } from 'react';
import { canGoBack, dropMark, movesOf, onStep } from './own-entry.ts';
import { closeNativePopup } from './native-popup.ts';
import { BackContext } from './popup.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

type Close = { current: () => void };

const mark = 'ndSheet';
/** The open sheets. The last one is on top. */
const sheets: Close[] = [];
let waiting = false;
let endSteps: (() => void) | undefined;

function hasEntry(): boolean {
  const state: unknown = history.state;
  return state instanceof Object && mark in state;
}

const moves = movesOf({ name: mark, depth: () => (hasEntry() ? 1 : 0), wanted: () => 0, settle });

function settle(): void {
  waiting = false;
  if (moves.isOn()) return;
  // A restored tab has only this entry. With its mark, a new sheet would get none, and Back would leave the page.
  if ((endSteps || sheets.length > 0) && hasEntry() && !canGoBack()) dropMark(mark);
  if (sheets.length > 0) {
    endSteps ??= onStep(back);
    if (!hasEntry()) history.pushState({ ...history.state, [mark]: true }, '');
  } else if (endSteps && hasEntry()) {
    // The sheet closed in a different way, so its entry must go too.
    moves.go(-1, 0);
  } else if (!moves.isLate()) {
    endSteps?.();
    endSteps = undefined;
  }
}

/** Waits for the end of the change, because the next sheet can take the entry of the last one. */
function plan(): void {
  if (waiting) return;
  waiting = true;
  setTimeout(settle);
}

function back(event: PopStateEvent): void {
  if (moves.hear(event)) return;
  if (!hasEntry() && !closeNativePopup()) sheets.at(-1)?.current();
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
