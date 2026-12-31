'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { nextStep, watchClock } from './clock.ts';
import type { TextSource } from './texts.ts';

// When a text that grows is drawn: at once after a pause, and then with the steps of the clock, three times a second. All
// growing texts, all spinners and the seconds of a page change in the same picture. A person reads slower than that, and
// without a graphics card each picture costs some milliseconds.

interface Pace {
  text: string;
  growing: boolean;
  /** Changes with each new `text` or `growing`. */
  version: number;
  /** A piece came after the last picture. */
  waits: boolean;
  readonly parts: Set<() => void>;
  stopClock: (() => void) | undefined;
  stopSource: (() => void) | undefined;
}

const paces = new WeakMap<TextSource, Pace>();

/** What the page shows of the source now. While no part watches, it is the newest text. */
function paceOf(source: TextSource): Pace {
  const pace = paces.get(source) ?? {
    text: '',
    growing: true,
    version: 0,
    waits: false,
    parts: new Set(),
    stopClock: undefined,
    stopSource: undefined,
  };
  paces.set(source, pace);
  if (pace.parts.size === 0) take(source, pace);
  return pace;
}

function take(source: TextSource, pace: Pace): void {
  const text = source.read();
  const growing = source.growing();
  pace.waits = false;
  if (text === pace.text && growing === pace.growing) return;
  pace.text = text;
  pace.growing = growing;
  pace.version += 1;
}

function rest(pace: Pace): void {
  pace.stopClock?.();
  pace.stopClock = undefined;
}

function show(source: TextSource, pace: Pace): void {
  take(source, pace);
  for (const change of pace.parts) change();
}

function hear(source: TextSource, pace: Pace): void {
  // The end does not wait, because the reader can use the answer now.
  if (!source.growing()) {
    rest(pace);
    show(source, pace);
    return;
  }
  if (pace.stopClock) {
    pace.waits = true;
    return;
  }
  show(source, pace);
  pace.stopClock = watchClock(nextStep, () => {
    if (pace.waits) show(source, pace);
    else rest(pace);
  });
}

/** Calls `change` when the page must draw the text again. */
export function watchText(source: TextSource, change: () => void): () => void {
  const pace = paceOf(source);
  const own = (): void => change();
  pace.stopSource ??= source.watch(() => hear(source, pace));
  pace.parts.add(own);
  return () => {
    pace.parts.delete(own);
    if (pace.parts.size > 0) return;
    pace.stopSource?.();
    pace.stopSource = undefined;
    rest(pace);
  };
}

export interface ShownText {
  text: string;
  /** More of it comes. A text without a source is complete. */
  growing: boolean;
}

/** The text as the page shows it now. */
export function shownText(source: TextSource): ShownText {
  const { text, growing } = paceOf(source);
  return { text, growing };
}

const never = (): (() => void) => () => undefined;
const zero = (): number => 0;

/** A text of an application that can be a source. The part draws again when it is time for a new picture. */
export function useText(text: string | TextSource): ShownText {
  const source = typeof text === 'string' ? undefined : text;
  const watch = useMemo(() => (source ? (change: () => void) => watchText(source, change) : never), [source]);
  const version = source ? () => paceOf(source).version : zero;
  useSyncExternalStore(watch, version, version);
  return typeof text === 'string' ? { text, growing: false } : shownText(text);
}
