import { useLayoutEffect, useStarted } from '@nodaic/ui/internal';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { watchNear, watchSize } from '../near.ts';
import type { GraphSize } from '../types.ts';
import type { GraphWords } from '../words.ts';
import { faultOf, limitsOf, type MermaidFault, type MermaidLimits } from './fault.ts';
import type { Loaded } from './load.ts';
import { enqueue } from './queue.ts';
import { keyOf, Recent } from './recent.ts';

/** A drawing has no color and no size of a look in it: the CSS gives them. So one drawing is for all looks. */
const drawings = new Recent<Loaded>(50);
const heights = new Recent<number>(200);

const nameOf = (text: string, { text: most, edges }: Required<MermaidLimits>, bare: boolean): string =>
  `${String(most)} ${String(edges)} ${bare ? 'bare' : ''} ${text}`;

export interface DrawingOptions {
  text: string;
  /** More of the text comes. */
  growing: boolean;
  limits: MermaidLimits | undefined;
  words: GraphWords;
  /** The part shows the title above the drawing. */
  bare?: boolean;
  onFault: ((fault: MermaidFault) => void) | undefined;
}

export interface DrawingState {
  /** The last correct drawing. */
  loaded: Loaded | undefined;
  fault: MermaidFault | undefined;
  /** The part is near the view. */
  near: boolean;
}

/** Draws the text when it is complete and near the view, one diagram of the page after the other. */
export function useDrawing(area: RefObject<HTMLElement | null>, options: DrawingOptions): DrawingState {
  const { text, growing, limits: own, words, bare = false, onFault } = options;
  const limits = useMemo(() => limitsOf({ text: own?.text, edges: own?.edges }), [own?.text, own?.edges]);
  const name = nameOf(text, limits, bare);
  const started = useStarted();
  const known = started && !growing ? drawings.get(name) : undefined;
  const [last, setLast] = useState<{ text: string; loaded: Loaded } | null>(null);
  const [wrong, setWrong] = useState<{ name: string; fault: MermaidFault } | null>(null);
  const [near, setNear] = useState(false);
  const latest = useRef({ words, onFault });
  useEffect(() => {
    latest.current = { words, onFault };
  });

  useEffect(() => (area.current ? watchNear(area.current, setNear) : undefined), [area]);

  const isKnown = known !== undefined;
  useEffect(() => {
    if (growing || isKnown || !near) return undefined;
    let active = true;
    const cancel = enqueue(async () => {
      try {
        const { load } = await import('./load.ts');
        if (!active) return;
        const loaded = drawings.get(name) ?? (await load(text, limits, bare));
        drawings.set(name, loaded);
        if (!active) return;
        setLast({ text, loaded });
        setWrong(null);
      } catch (error) {
        if (!active) return;
        const fault = faultOf(error, latest.current.words);
        setWrong({ name, fault });
        latest.current.onFault?.(fault);
      }
    });
    return () => {
      active = false;
      cancel();
    };
  }, [text, name, growing, isKnown, limits, bare, near]);

  // A text that grows is often wrong in its last line. The last good diagram stays then.
  const kept = !growing && last && text.startsWith(last.text) ? last.loaded : undefined;
  const loaded = known ?? kept;
  return { loaded, fault: loaded || wrong?.name !== name ? undefined : wrong.fault, near };
}

const step = (width: number): number => Math.round(width / 40);

export interface Reserve {
  /** How the part shows the drawing. Each way has its own height. */
  kind: string;
  text: string;
  isDrawn: boolean;
  /** The height that the application knows. */
  first: number | undefined;
  guess: (width: number) => number;
  onDrawn: ((size: GraphSize) => void) | undefined;
}

/**
 * The height that the place of a drawing keeps free: the one from the application, the one from the last time with this
 * width, or a guess.
 */
export function useReserved(
  area: RefObject<HTMLElement | null>,
  { kind, text, isDrawn, first, guess, onDrawn }: Reserve,
): number {
  const key = useMemo(() => keyOf(text), [text]);
  // The server does not know the width.
  const [width, setWidth] = useState(640);
  const tell = useRef(onDrawn);
  useEffect(() => {
    tell.current = onDrawn;
  });
  useLayoutEffect(() => {
    // The first width comes from the page, before it shows.
    if (area.current) setWidth(area.current.clientWidth || 640);
  }, [area]);
  useEffect(() => {
    if (!area.current) return undefined;
    return watchSize(area.current, (now, height) => {
      if (isDrawn && height > 0) {
        heights.set(`${kind} ${String(step(now))} ${key}`, Math.round(height));
        tell.current?.({ width: Math.round(now), height: Math.round(height) });
      }
      setWidth((old) => (step(old) === step(now) ? old : now));
    });
  }, [area, isDrawn, kind, key]);
  const known = first !== undefined && first > 0 ? first : undefined;
  return Math.round(known ?? heights.get(`${kind} ${String(step(width))} ${key}`) ?? guess(width));
}
