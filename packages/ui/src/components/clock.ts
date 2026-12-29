'use client';

import { useCallback, useSyncExternalStore } from 'react';

// One timer for all times that a page shows. Each text says when it can change next, so an old message costs nothing
// until its text is different. Without a text, and in a page that nobody sees, there is no timer.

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

function watch(next: (now: number) => number, change: () => void): () => void {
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
  const subscribe = useCallback((change: () => void) => watch(next, change), [next]);
  return useSyncExternalStore(
    subscribe,
    () => read(Date.now()),
    () => server,
  );
}

/** For a test: the number of texts that wait for the clock, and if it runs. */
export function clockState(): { texts: number; running: boolean } {
  return { texts: watchers.size, running: timer !== undefined };
}
