import { useLayoutEffect, type NearRange } from '@nodaic/ui/internal';
import { useMemo, useRef, useState, type RefObject } from 'react';
import type { Entry } from './talk-entries.ts';
import type { Piece } from './talk-plan.ts';
import type { TextFormat } from './text-format.ts';
import { countOf, rangeAt, rangesOf, showMarks } from './talk-marks.ts';

/** What "Find" found. */
export interface Found {
  count: number;
  /** The one in view, from 1. It is 0 without a hit. */
  at: number;
}

interface Hit {
  /** The piece, and which of the hits in it. */
  key: string;
  nth: number;
}

interface Search {
  text: string;
  hits: readonly Hit[];
  /** The hit in view, from 0. */
  at: number;
}

export interface MarksOptions<Item extends Entry> {
  view: RefObject<HTMLElement | null>;
  body: RefObject<HTMLElement | null>;
  pieces: readonly Piece<Item>[];
  range: NearRange;
  format: TextFormat;
  elementsOf: (body: HTMLElement) => readonly Element[];
  /** Goes to a part of a piece. */
  goTo: (key: string, part: (element: Element) => Range | null) => void;
}

export interface Marks {
  /** Looks for a text, and goes to the first hit after the start of the view. An empty text ends it. */
  find: (text: string) => Found;
  findNext: (by: 1 | -1) => Found;
  /** The mark of an answer below a point. */
  markAt: (x: number, y: number) => { entry: string; mark: string } | undefined;
}

/** The words of a piece, as a person sees them. */
function wordsOf<Item extends Entry>(piece: Piece<Item>, format: TextFormat): string {
  if (piece.kind === 'block') {
    const block = piece.tail?.read() ?? piece.block;
    return format.words?.(block) ?? block.text;
  }
  if (piece.kind !== 'entry') return '';
  const entry: Entry = piece.entry;
  if (entry.kind === 'user' || entry.kind === 'line') return entry.text;
  if (entry.kind === 'step') return `${entry.action}${entry.subject ?? ''}${entry.result ?? ''}`;
  if (entry.kind === 'turn') return `${entry.text}${entry.parts?.map(({ text }) => text).join('') ?? ''}`;
  return entry.kind === 'asked' ? `${entry.question} ${entry.answer}` : '';
}

/** The marks in the page: what somebody looks for, and the words that an answer marks. They cost no element. */
export function useMarks<Item extends Entry>(options: MarksOptions<Item>): Marks {
  const latest = useRef(options);
  const search = useRef<Search>(undefined);
  const claims = useRef<{ entry: string; mark: string; range: Range }[]>([]);
  const [owner] = useState(() => ({}));

  const marks = useMemo(() => {
    const draw = (): void => {
      const { body, pieces, range, elementsOf } = latest.current;
      const { current: element } = body;
      if (!element) return;
      const now = search.current;
      const inPage = pieces.slice(range.first, range.end);
      const marked = inPage.some((piece) => piece.kind === 'block' && piece.entry.marks !== undefined);
      element.toggleAttribute('data-nd-find', now !== undefined);
      element.toggleAttribute('data-nd-claims', marked);
      const found: Range[] = [];
      const current: Range[] = [];
      claims.current = [];
      if (now || marked) {
        const elements = elementsOf(element);
        for (const [at, piece] of inPage.entries()) {
          const own = elements[at];
          if (!own) continue;
          if (piece.kind === 'block')
            for (const { id, words } of piece.entry.marks ?? [])
              for (const place of rangesOf(own, words).slice(0, 1))
                claims.current.push({ entry: piece.entry.id, mark: id, range: place });
          if (!now) continue;
          const hit = now.hits[now.at];
          for (const [nth, place] of rangesOf(own, now.text).entries())
            (hit?.key === piece.key && hit.nth === nth ? current : found).push(place);
        }
      }
      showMarks(owner, 'found', found);
      showMarks(owner, 'found-current', current);
      showMarks(
        owner,
        'claim',
        claims.current.map(({ range: place }) => place),
      );
    };
    const show = (): Found => {
      const now = search.current;
      const hit = now?.hits[now.at];
      if (!now || !hit) return { count: 0, at: 0 };
      latest.current.goTo(hit.key, (element) => rangesOf(element, now.text)[hit.nth] ?? null);
      draw();
      return { count: now.hits.length, at: now.at + 1 };
    };
    return {
      draw,
      find: (text: string): Found => {
        const { pieces, range, format, body, view, elementsOf } = latest.current;
        if (text.trim() === '') {
          search.current = undefined;
          draw();
          return { count: 0, at: 0 };
        }
        const hits = pieces.flatMap((piece) =>
          Array.from({ length: countOf(wordsOf(piece, format), text) }, (_, nth) => ({
            key: piece.key,
            nth,
          })),
        );
        const top = view.current?.getBoundingClientRect().top ?? 0;
        const elements = body.current ? elementsOf(body.current) : [];
        const seen = elements.findIndex((element) => element.getBoundingClientRect().bottom > top);
        const from = new Set(pieces.slice(range.first + Math.max(seen, 0)).map(({ key }) => key));
        search.current = {
          text,
          hits,
          at: Math.max(
            hits.findIndex(({ key }) => from.has(key)),
            0,
          ),
        };
        draw();
        return show();
      },
      findNext: (by: 1 | -1): Found => {
        const now = search.current;
        if (now && now.hits.length > 0) now.at = (now.at + by + now.hits.length) % now.hits.length;
        return show();
      },
      markAt: (x: number, y: number) => {
        const range = rangeAt(
          claims.current.map((claim) => claim.range),
          x,
          y,
        );
        return claims.current.find((claim) => claim.range === range);
      },
      stop: () => {
        for (const kind of ['found', 'found-current', 'claim'] as const) showMarks(owner, kind, []);
      },
    };
  }, [owner]);

  const { pieces, range } = options;
  useLayoutEffect(() => {
    latest.current = options;
  });
  // New elements have no marks yet.
  useLayoutEffect(() => marks.draw(), [marks, pieces, range]);
  useLayoutEffect(() => marks.stop, [marks]);
  return marks;
}
