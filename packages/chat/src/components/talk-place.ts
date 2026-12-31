// Where the reader is in a conversation, as plain data. A list keeps it for the next visit, and an application can keep it for
// longer than the page.
import type { NearPlace } from '@nodaic/ui/internal';
import type { Entry } from './talk-entries.ts';
import { around, type Piece } from './talk-plan.ts';

/** A place in an entry. It is plain data, so you can keep it as JSON. */
export interface EntryPlace {
  id: string;
  /** How far the start of the entry went up, in pixels. With 0, it is at the start of the view, below the usual space. */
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
  const own = pieces.find((piece) => piece.key === key);
  if (own) return { key, above: offset };
  // The first part of the entry, or the closed line that has it.
  const line = around<Item>(entries, id)?.[0]?.id ?? id;
  const first = pieces.find((piece) => 'entry' in piece && piece.entry.id === line);
  return first && { key: first.key, above: line === id && part === undefined ? offset : 0 };
}

/** What the reader of one conversation does. It changes without a new drawing. */
export class Reader {
  /** The list does not have this place yet. As soon as it does, it goes there. */
  #awaited: EntryPlace | undefined;

  constructor(awaited: EntryPlace | undefined) {
    this.#awaited = awaited;
  }
  get awaited(): EntryPlace | undefined {
    return this.#awaited;
  }
  /** The list is at the place, or the person went to a different one. */
  endWait(): void {
    this.#awaited = undefined;
  }
}
