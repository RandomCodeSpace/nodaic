import type { ReactNode } from 'react';
import type { Tone } from './tone.ts';

export interface ToastOptions {
  title: ReactNode;
  description?: ReactNode;
  tone?: Tone;
  /** One button, for example "Undo". A press also closes the message. */
  action?: { label: string; onClick: () => void };
  /** The time in milliseconds. 0 keeps the message until the user closes it. */
  timeout?: number;
}

export interface Message extends ToastOptions {
  readonly id: number;
}

/** The time of a message. While something holds the messages, it has no `timer`. */
interface Clock {
  readonly full: number;
  left: number;
  since: number;
  timer?: ReturnType<typeof setTimeout>;
}

/** The newest is the first. */
let messages: readonly Message[] = [];
let count = 0;
const clocks = new Map<number, Clock>();
const holds = new Set<object>();
const places = new Set<() => void>();

function show(next: readonly Message[]): void {
  messages = next;
  for (const draw of places) draw();
}

function runClocks(): void {
  for (const [id, clock] of clocks) {
    const runs = holds.size === 0;
    if (runs === (clock.timer !== undefined)) continue;
    if (runs) {
      clock.since = Date.now();
      clock.timer = setTimeout(closeMessage, clock.left, id);
    } else {
      clearTimeout(clock.timer);
      delete clock.timer;
      clock.left = Math.max(0, clock.left - (Date.now() - clock.since));
    }
  }
}

export function closeMessage(id: number): void {
  clearTimeout(clocks.get(id)?.timer);
  clocks.delete(id);
  if (messages.some((message) => message.id === id)) show(messages.filter((message) => message.id !== id));
}

/**
 * Shows a short message, from any code. A `Toaster` must be in the page. It gives a function that
 * closes the message.
 */
export function toast(options: ToastOptions): () => void {
  count += 1;
  const id = count;
  // A message with a button needs more time.
  const full = options.timeout ?? (options.action ? 10_000 : 5000);
  if (full > 0) clocks.set(id, { full, left: full, since: 0 });
  show([{ ...options, id }, ...messages]);
  runClocks();
  return () => closeMessage(id);
}

/** The time of all messages stops until the result runs. With `again`, each one has its full time after it. */
export function holdMessages(again = false): () => void {
  const own = {};
  holds.add(own);
  runClocks();
  return () => {
    if (!holds.delete(own)) return;
    if (again) for (const clock of clocks.values()) clock.left = clock.full;
    runClocks();
  };
}

export const readMessages = (): readonly Message[] => messages;

/** Without a place, nobody sees a message, so none stays. */
export function watchMessages(draw: () => void): () => void {
  places.add(draw);
  return () => {
    places.delete(draw);
    if (places.size > 0) return;
    for (const { id } of messages) closeMessage(id);
  };
}
