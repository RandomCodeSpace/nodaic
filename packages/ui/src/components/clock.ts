'use client';

import { useCallback, useSyncExternalStore } from 'react';

// One timer for a page: for all times that it shows, and for the steps of all spinners. Each part says when it can change
// next, so an old message costs nothing until its text is different. Changes that are due together come in one picture:
// a spinner changes at each full second, and the seconds change there too. Without a part that waits, and in a page
// that nobody sees, there is no timer.

export interface ClockText {
  /** The text at this moment. It must stay the same until `next`. */
  read: (now: number) => string;
  /** The next moment when the text can be different. With `Infinity`, it never changes. */
  next: (now: number) => number;
}

interface Watcher {
  due: number;
  next: (now: number) => number;
  change: () => void;
}

const watchers = new Set<Watcher>();
let timer: ReturnType<typeof setTimeout> | undefined;
/** The moment of the timer. */
let planned = Infinity;

function plan(): void {
  clearTimeout(timer);
  timer = undefined;
  planned = Infinity;
  if (document.hidden) return;
  for (const { due } of watchers) planned = Math.min(planned, due);
  if (planned < Infinity) timer = setTimeout(tick, Math.max(0, planned - Date.now()));
}

function tick(): void {
  const now = Date.now();
  for (const watcher of watchers)
    if (watcher.due <= now) {
      watcher.due = watcher.next(now);
      watcher.change();
    }
  plan();
}

function seen(): void {
  if (document.hidden) plan();
  else tick();
}

/** The steps of the page in each second. The last one is the full second, where the times change too. */
const steps = [333, 667, 1000];

/** The last part of each second, in which a spinner is dim. It starts with a step, so it comes in the picture of a text that grows. */
const dimFrom = 667;

export const isDim = (now: number): boolean => now % 1000 >= dimFrom;

/** The next change of all spinners. */
export function nextBlink(now: number): number {
  return now - (now % 1000) + (isDim(now) ? 1000 : dimFrom);
}

/** The next step of a text that grows. */
export function nextStep(now: number): number {
  const part = now % 1000;
  return now - part + (steps.find((step) => step > part) ?? 1000);
}

/** Calls `change` at each moment that `next` gives. Returns how to stop. */
export function watchClock(next: (now: number) => number, change: () => void): () => void {
  const now = Date.now();
  const watcher = { due: next(now), next, change };
  // A text that never changes again needs no clock.
  if (watcher.due === Infinity) return () => undefined;
  if (watchers.size === 0) document.addEventListener('visibilitychange', seen);
  watchers.add(watcher);
  // A list of messages starts many texts together. Only an earlier moment needs a new timer.
  if (watcher.due < planned) plan();
  return () => {
    watchers.delete(watcher);
    if (watchers.size > 0) return;
    document.removeEventListener('visibilitychange', seen);
    plan();
  };
}

/** A text that follows the clock. `server` is the text before the script starts. */
export function useClock({ read, next }: ClockText, server: string): string {
  const subscribe = useCallback((change: () => void) => watchClock(next, change), [next]);
  return useSyncExternalStore(
    subscribe,
    () => read(Date.now()),
    () => server,
  );
}

/** For a test: the number of parts that wait for the clock, and if it runs. */
export function clockState(): { waiting: number; running: boolean } {
  return { waiting: watchers.size, running: timer !== undefined };
}
