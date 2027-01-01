import { isBelowLines, useLayoutEffect, type Found, type NearRange } from '@nodaic/ui/internal';
import { useState, type RefObject } from 'react';
import type { Entry } from './talk-entries.ts';
import type { Piece } from './talk-plan.ts';
import { countOf, rangeAt, rangesOf, showMarks } from './talk-marks.ts';
import { saidOf, type Voice } from './talk-said.ts';

export type { Found };

interface Hit {
  /** The piece, and which of the hits in it. */
  key: string;
  nth: number;
  /** The entry of the piece. */
  id: string;
}

interface Search {
  text: string;
  hits: readonly Hit[];
  /** The hit in view, from 0. */
  at: number;
  /** There is no hit yet, and the list still gets older or newer entries. The first hit in them comes to the view. */
  waits: boolean;
  /** How many hits a piece has. A piece stays the same object until it changes, so a new part of the history costs only itself. */
  counts: WeakMap<Piece, number>;
}

export interface MarksOptions<Item extends Entry> {
  view: RefObject<HTMLElement | null>;
  body: RefObject<HTMLElement | null>;
  pieces: readonly Piece<Item>[];
  range: NearRange;
  voice: Voice;
  /** So many lines of a message show before it is open. */
  messageLines: number | undefined;
  /** More of the history comes. */
  loads: boolean;
  elementsOf: (body: HTMLElement) => readonly Element[];
  /** All pieces, also the steps in entries that are closed. */
  everything: () => readonly Piece<Item>[];
  /** Opens what is around an entry, and draws it. With `itself`, the entry opens too. */
  reveal: (id: string, itself: boolean) => void;
  /** The search ends. The place in view stays, and all others that it opened close again. */
  onEnd: (id: string | undefined) => void;
  /** New entries changed the number of hits. */
  onFound: (found: Found) => void;
  /** Goes to a part of a piece. */
  goTo: (key: string, part: (element: Element) => Range | null) => void;
}

export interface Marks {
  /** Looks for a text, and goes to the first hit after the start of the view. An empty text ends it. */
  find: (text: string) => Found;
  /** With 0, it goes to the same hit again. */
  findNext: (by: 1 | -1 | 0) => Found;
  /** Where the hit in view is, in the window. */
  place: () => DOMRect | undefined;
  /** The mark of an answer below a point. */
  markAt: (x: number, y: number) => { entry: string; mark: string } | undefined;
}

/** A search looks for new entries so late, in milliseconds. */
const pause = 300;

/** The words of a piece, as a person sees them. */
export function wordsOf<Item extends Entry>(piece: Piece<Item>, voice: Voice): string {
  if (piece.kind === 'block') {
    const block = piece.tail?.read() ?? piece.block;
    return voice.format.words?.(block) ?? block.text;
  }
  return piece.kind === 'entry' ? saidOf(piece.entry, piece.open, voice) : '';
}

/** "Find" does not know the words of what the application draws, so they get no mark. */
const isKnown = (piece: Piece): boolean =>
  piece.kind === 'block' || (piece.kind === 'entry' && piece.entry.kind !== 'own');

interface Engine<Item extends Entry> extends Marks {
  /** The options of the last picture. */
  set: (options: MarksOptions<Item>) => void;
  /** Marks what is in the page now. */
  draw: () => void;
  refresh: () => void;
  stop: () => void;
}

function createMarks<Item extends Entry>(first: MarksOptions<Item>): Engine<Item> {
  let latest = first;
  let search: Search | undefined;
  let claims: { entry: string; mark: string; range: Range }[] = [];
  /** The hit in view. */
  let shown: Range | undefined;
  const owner = {};
  const draw = (): void => {
    const { body, pieces, range, elementsOf } = latest;
    const { current: element } = body;
    if (!element) return;
    const now = search;
    const inPage = pieces.slice(range.first, range.end);
    const marked = inPage.some((piece) => piece.kind === 'block' && piece.entry.marks !== undefined);
    element.toggleAttribute('data-nd-find', now !== undefined);
    element.toggleAttribute('data-nd-claims', marked);
    const found: Range[] = [];
    const current: Range[] = [];
    claims = [];
    if (now || marked) {
      const elements = elementsOf(element);
      for (const [at, piece] of inPage.entries()) {
        const own = elements[at];
        if (!own) continue;
        if (piece.kind === 'block')
          for (const { id, words } of piece.entry.marks ?? [])
            for (const place of rangesOf(own, words).slice(0, 1))
              claims.push({ entry: piece.entry.id, mark: id, range: place });
        if (!now || !isKnown(piece)) continue;
        const hit = now.hits[now.at];
        for (const [nth, place] of rangesOf(own, now.text).entries())
          (hit?.key === piece.key && hit.nth === nth ? current : found).push(place);
      }
    }
    [shown] = current;
    showMarks(owner, 'found', found);
    showMarks(owner, 'found-current', current);
    showMarks(
      owner,
      'claim',
      claims.map(({ range: place }) => place),
    );
  };
  const foundNow = (): Found => {
    const now = search;
    return now && now.hits.length > 0 ? { count: now.hits.length, at: now.at + 1 } : { count: 0, at: 0 };
  };
  const show = (): Found => {
    const now = search;
    const hit = now?.hits[now.at];
    if (!now || !hit) return foundNow();
    const piece = latest.pieces.find(({ key }) => key === hit.key);
    // A long message shows only its start.
    const isBelow =
      piece?.kind === 'entry' && !piece.open && hit.nth >= countOf(wordsOf(piece, latest.voice), now.text);
    if (!piece || isBelow) latest.reveal(hit.id, isBelow);
    let isCut = false;
    const go = (): void =>
      latest.goTo(hit.key, (element) => {
        const range = rangesOf(element, now.text)[hit.nth] ?? null;
        const box = element.querySelector<HTMLElement>(
          ':scope > .nd-talk-card > .nd-talk-text > .nd-more-box',
        );
        const { messageLines: lines } = latest;
        isCut =
          piece?.kind === 'entry' &&
          !piece.open &&
          !isBelow &&
          lines !== undefined &&
          range !== null &&
          box?.contains(range.startContainer) === true &&
          isBelowLines(box, lines, range);
        return range;
      });
    go();
    // Only the page knows which words are below the lines that show.
    if (isCut) {
      latest.reveal(hit.id, true);
      go();
    }
    draw();
    return foundNow();
  };
  const countIn = (piece: Piece<Item>, text: string, counts: WeakMap<Piece, number>): number => {
    // The last block of an answer that grows changes in itself.
    const isLive = piece.kind === 'block' && piece.tail !== undefined;
    const count = (isLive ? undefined : counts.get(piece)) ?? countOf(wordsOf(piece, latest.voice), text);
    counts.set(piece, count);
    return count;
  };
  const hitsOf = (text: string, counts: WeakMap<Piece, number>): Hit[] => {
    const { everything } = latest;
    return everything().flatMap((piece) =>
      'entry' in piece
        ? Array.from({ length: countIn(piece, text, counts) }, (_, nth) => ({
            key: piece.key,
            nth,
            id: piece.entry.id,
          }))
        : [],
    );
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** The list is a different one. The hit in view stays the same. */
  const refresh = (): void => {
    if (!search) return;
    // An answer that grows gives many new lists.
    timer ??= setTimeout(() => {
      timer = undefined;
      const now = search;
      if (!now) return;
      const hits = hitsOf(now.text, now.counts);
      const old = now.hits[now.at];
      const at = hits.findIndex(({ key, nth }) => key === old?.key && nth === old.nth);
      const comes = now.waits && hits.length > 0;
      search = {
        ...now,
        hits,
        // The nearest one of the older entries is the last one.
        at: comes ? hits.length - 1 : Math.max(at, 0),
        waits: now.waits && !comes && latest.loads,
      };
      if (comes) show();
      else draw();
      latest.onFound(foundNow());
    }, pause);
  };
  return {
    set: (options) => {
      latest = options;
    },
    draw,
    refresh,
    find: (text: string): Found => {
      const { pieces, range, body, view, elementsOf, everything } = latest;
      if (text.trim() === '') {
        const old = search;
        search = undefined;
        if (old) latest.onEnd(old.hits[old.at]?.id);
        draw();
        return { count: 0, at: 0 };
      }
      const counts = new WeakMap<Piece, number>();
      const hits = hitsOf(text, counts);
      const top = view.current?.getBoundingClientRect().top ?? 0;
      const elements = body.current ? elementsOf(body.current) : [];
      const seen = elements.findIndex((element) => element.getBoundingClientRect().bottom > top);
      // With one more letter, the place in view stays if it still has the text.
      const start = search?.hits[search.at]?.key ?? pieces[range.first + Math.max(seen, 0)]?.key;
      const all = everything();
      const from = new Set(all.slice(all.findIndex(({ key }) => key === start)).map(({ key }) => key));
      search = {
        text,
        hits,
        at: Math.max(
          hits.findIndex(({ key }) => from.has(key)),
          0,
        ),
        waits: hits.length === 0 && latest.loads,
        counts,
      };
      draw();
      return show();
    },
    findNext: (by: 1 | -1 | 0): Found => {
      const now = search;
      if (now && now.hits.length > 0) now.at = (now.at + by + now.hits.length) % now.hits.length;
      return show();
    },
    place: () => shown?.getBoundingClientRect(),
    markAt: (x: number, y: number) => {
      const range = rangeAt(
        claims.map((claim) => claim.range),
        x,
        y,
      );
      return claims.find((claim) => claim.range === range);
    },
    stop: () => {
      clearTimeout(timer);
      timer = undefined;
      for (const kind of ['found', 'found-current', 'claim'] as const) showMarks(owner, kind, []);
    },
  };
}

/** The marks in the page: what somebody looks for, and the words that an answer marks. They cost no element. */
export function useMarks<Item extends Entry>(options: MarksOptions<Item>): Marks {
  const [marks] = useState(() => createMarks(options));
  const { pieces, range } = options;
  useLayoutEffect(() => marks.set(options));
  // New elements have no marks yet.
  useLayoutEffect(() => marks.draw(), [marks, pieces, range]);
  useLayoutEffect(() => marks.refresh(), [marks, pieces]);
  useLayoutEffect(() => marks.stop, [marks]);
  return marks;
}
