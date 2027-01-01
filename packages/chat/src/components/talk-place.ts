// Where the reader is in a conversation, as plain data. A list keeps it for the next visit, and an application can keep it for
// longer than the page.
import type { NearPlace } from '@nodaic/ui/internal';
import type { Entry } from './talk-entries.ts';
import { around, type Piece, type Side } from './talk-plan.ts';

/** A place in an entry. It is plain data, so you can keep it as JSON. */
export interface EntryPlace {
  id: string;
  /**
   * How far the start of the entry went up, in pixels. With 0, it is at the start of the view, below the usual space. The place
   * is never after the end of the entry.
   */
  offset: number;
  /**
   * Which part of the entry it is, for example a paragraph of a long answer. `offset` is then from the start of this part, so
   * the place is exact also with a different width. `control.place()` gives it. Give it back as it is.
   */
  part?: string | undefined;
}

/** `end`: the reader is at the end, and the list follows it. */
export type ConversationPlace = 'end' | EntryPlace;

/** The place that the engine of the list knows, for an application. The key of a piece is the id of its entry, and its part. */
export function placeOf(pieces: readonly Piece[], near: NearPlace): ConversationPlace | undefined {
  if (near.end) return 'end';
  const piece = pieces.find(({ key }) => key === near.key);
  if (!piece) return undefined;
  const id = 'entry' in piece ? piece.entry.id : piece.key;
  return {
    id,
    offset: near.above,
    ...(piece.key !== id && { part: piece.key.slice(id.length + 1) }),
  };
}

/** The same place for the engine. Nothing: the list does not have the entry. */
export function nearOf<Item extends Entry>(
  pieces: readonly Piece<Item>[],
  entries: readonly Item[],
  { id, offset, part }: EntryPlace,
): Exclude<NearPlace, { end: true }> | undefined {
  const key = part === undefined ? id : `${id} ${part}`;
  const last = pieces.findLast((piece) => 'entry' in piece && piece.entry.id === id)?.key;
  const own = pieces.find((piece) => piece.key === key);
  if (own) return { key, above: offset, last };
  // The first part of the entry, or the closed line that has it.
  const line = around<Item>(entries, id)?.[0]?.id ?? id;
  const first = pieces.find((piece) => 'entry' in piece && piece.entry.id === line);
  return first && { key: first.key, above: line === id && part === undefined ? offset : 0, last };
}

/** After this time, a new move asks for the same page again, and an old move asks for no page any more, in milliseconds. */
const soon = 1000;

/** What the reader of one conversation does. It changes without a new drawing. */
export class Reader {
  /** The list does not have this place yet. As soon as it does, it goes there. */
  #awaited: EntryPlace | undefined;
  /** When the reader last went to this side, since its last page. */
  readonly #went: Record<Side, number> = { older: -Infinity, newer: -Infinity };
  /** The page that the application was asked for: the entry at the end of the list, and when it was. */
  readonly #asked: Record<Side, { edge: string; time: number } | undefined> = {
    older: undefined,
    newer: undefined,
  };
  /**
   * A short list gets pages only from this side: the one that the reader went to last. With both, an application that keeps some
   * pages would never end.
   */
  #fills: Side | undefined;
  /** The person went to the end and rests there, so no page comes to fill the list. */
  #rests = false;
  #goal: Side | undefined;
  /** Where the last wheel, key or finger goes. A finger and a wheel go on for some time. */
  towards: Side | 'both' | undefined;

  constructor(awaited: EntryPlace | undefined) {
    this.#awaited = awaited;
  }
  get awaited(): EntryPlace | undefined {
    return this.#awaited;
  }
  /** The person wants this true end of the history, and its page is on the way. */
  get goal(): Side | undefined {
    return this.#goal;
  }
  /** The list is at the place, or the person went to a different one. */
  leave(): void {
    this.#awaited = undefined;
    this.#goal = undefined;
  }
  leaveFor(goal: Side): void {
    this.#awaited = undefined;
    this.#goal = goal;
  }
  /** The person went back to the end with one press: what they did before does not count any more. */
  rest(): void {
    this.#went.older = -Infinity;
    this.#went.newer = -Infinity;
    this.towards = undefined;
    this.#rests = true;
  }
  go(side: Side): void {
    this.#went[side] = performance.now();
    // The way back ends the way there.
    this.#went[side === 'older' ? 'newer' : 'older'] = -Infinity;
    this.#fills = side;
    this.#rests = false;
    const asked = this.#asked[side];
    if (asked && performance.now() - asked.time > soon) this.answered(side);
  }
  goesTo(side: Side): boolean {
    return performance.now() - this.#went[side] < soon;
  }
  ask(side: Side, edge: string): void {
    this.#went[side] = -Infinity;
    this.#asked[side] = { edge, time: performance.now() };
  }
  isAsked(side: Side, edge: string): boolean {
    return this.#asked[side]?.edge === edge;
  }
  answered(side: Side): void {
    this.#asked[side] = undefined;
  }
  fillsFrom(side: Side): boolean {
    if (this.#rests) return false;
    this.#fills ??= side;
    return this.#fills === side;
  }
}
