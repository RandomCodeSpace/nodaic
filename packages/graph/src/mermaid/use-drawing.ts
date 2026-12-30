import { useLayoutEffect, useStarted } from '@nodaic/ui/internal';
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { isVertical } from '../geometry.ts';
import { remOfPage, watchNear, watchSize } from '../near.ts';
import type { GraphSize } from '../types.ts';
import type { GraphWords } from '../words.ts';
import { faultOf, limitsOf, type MermaidFault, type MermaidLimits } from './fault.ts';
import type { Flowchart } from './flowchart.ts';
import type { Loaded, LoadedFlow } from './load.ts';
import { isTurnBetter, needsTurn, sizeOf, stepped } from './plan.ts';
import type { AheadJob, AheadView, Found } from './ahead.ts';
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
  limits: Required<MermaidLimits>;
  /** Shows this fault, if the text is wrong. */
  fail: (error: unknown) => void;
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

  const fail = useCallback(
    (error: unknown): void => {
      const fault = faultOf(error, latest.current.words);
      setWrong({ name, fault });
      latest.current.onFault?.(fault);
    },
    [name],
  );

  // A different try can only help if the code did not come.
  const isWrong = wrong?.name === name && wrong.fault.kind !== 'code';
  const isKnown = known !== undefined || isWrong;
  useEffect(() => {
    if (growing || isKnown || !near) return undefined;
    let active = true;
    const cancel = enqueue(async () => {
      try {
        const { load } = await import('./load.ts');
        if (!active) return;
        const isTooWide = (chart: Flowchart): boolean =>
          needsTurn(
            sizeOf(chart),
            isVertical(chart.direction),
            stepped(area.current?.clientWidth || 640),
            !bare,
          );
        const loaded = drawings.get(name) ?? (await load(text, { limits, bare, needsTurn: isTooWide }));
        drawings.set(name, loaded);
        if (!active) return;
        setLast({ text, loaded });
        setWrong(null);
      } catch (error) {
        if (active) fail(error);
      }
    });
    return () => {
      active = false;
      cancel();
    };
  }, [area, text, name, growing, isKnown, limits, bare, near, fail]);

  // A text that grows is often wrong in its last line. The last good diagram stays then.
  const kept = !growing && last && text.startsWith(last.text) ? last.loaded : undefined;
  const loaded = known ?? kept;
  return { loaded, fault: loaded || wrong?.name !== name ? undefined : wrong.fault, near, limits, fail };
}

/** The width of the place, in steps, so that a change of some pixels does not move a graph. */
export function useWidth(area: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(640);
  useLayoutEffect(() => {
    // The first width comes from the page, before it shows.
    if (area.current) setWidth(stepped(area.current.clientWidth || 640));
  }, [area]);
  useEffect(
    () => (area.current ? watchSize(area.current, (value) => setWidth(stepped(value))) : undefined),
    [area],
  );
  return width;
}

/** The head of a block has two lines below this width, in rem. The CSS has the same number. */
const narrow = 26;

/** `undefined` until it is measured, which is before the browser shows the part. */
export function useNarrow(block: RefObject<HTMLElement | null>): boolean | undefined {
  const [isNarrow, setNarrow] = useState<boolean>();
  useLayoutEffect(() => {
    if (block.current) setNarrow(block.current.clientWidth < narrow * remOfPage());
  }, [block]);
  useEffect(
    () =>
      block.current
        ? watchSize(block.current, (width) => setNarrow(width < narrow * remOfPage()))
        : undefined,
    [block],
  );
  return isNarrow;
}

export interface ShownFlow {
  chart: Flowchart;
  isTurned: boolean;
}

/**
 * The flowchart for a place of this width: the one of the author, or the one that goes down. It is `undefined` until both
 * are there. A choice stays while the width changes only a little, and while the person has a view of their own.
 */
export function useFlow(
  loaded: Loaded | undefined,
  width: number,
  { isPage, isHeld = false }: { isPage: boolean; isHeld?: boolean },
): ShownFlow | undefined {
  const flow = loaded && 'chart' in loaded ? loaded : undefined;
  const [choice, setChoice] = useState<{ flow: LoadedFlow; width: number; isTurned: boolean } | null>(null);
  const [, setReady] = useState<LoadedFlow | null>(null);
  const own = useMemo(() => (flow ? sizeOf(flow.chart) : undefined), [flow]);
  const isWaiting =
    flow !== undefined &&
    own !== undefined &&
    flow.turned === undefined &&
    needsTurn(own, isVertical(flow.chart.direction), width, isPage);
  useEffect(() => {
    if (!flow || !isWaiting) return undefined;
    let active = true;
    const turn = async (): Promise<void> => {
      await flow.turn();
      if (active) setReady(flow);
    };
    void turn();
    return () => {
      active = false;
    };
  }, [flow, isWaiting]);

  if (!flow || !own) return undefined;
  const last = choice?.flow === flow ? choice : undefined;
  if (isWaiting && !last) return undefined;
  const isNear = last !== undefined && Math.abs(last.width - width) <= 20;
  const isTurned =
    last && (isHeld || isNear || isWaiting)
      ? last.isTurned
      : isTurnBetter(own, flow.turned && sizeOf(flow.turned), width, isPage);
  if (!last || (!isHeld && !isNear && !isWaiting && last.width !== width))
    setChoice({ flow, width, isTurned });
  return { chart: (isTurned && flow.turned) || flow.chart, isTurned };
}

/** The browser keeps the text in its place if something above the view gets a different height. Safari does not. */
const keepsPlace = (): boolean => CSS.supports('overflow-anchor', 'auto');

const step = (width: number): number => Math.floor(width / 20);

type AnyView = AheadView | 'source';

export interface Reserve<View extends AnyView> {
  /**
   * How the part shows the drawing, and a flowchart with this number of steps. Each way has its own height. A `source`
   * has the height of its text.
   */
  viewFor: (nodes?: number) => View;
  text: string;
  /** There is a drawing, or the place for one shows its text. */
  isDrawn: boolean;
  /** The height that the application knows. */
  first: number | undefined;
  guess: (width: number, view: View) => number;
  onDrawn: ((size: GraphSize) => void) | undefined;
  /** For a part that is far from the view and has no height yet: how to find it now. */
  ahead: Pick<AheadJob, 'limits' | 'bare' | 'fail'> | undefined;
}

export interface Reserved<View extends AnyView> {
  height: number;
  view: View;
  /** What the page knows about a diagram that is not drawn yet. */
  found: Found | undefined;
}

/**
 * The height that the place of a drawing keeps free: the one from the application, the one from the last time with this
 * width, or a guess.
 */
export function useReserved<View extends AnyView>(
  area: RefObject<HTMLElement | null>,
  { viewFor, text, isDrawn, first, guess, onDrawn, ahead }: Reserve<View>,
): Reserved<View> {
  const key = useMemo(() => keyOf(text), [text]);
  const [last, setLast] = useState<{ name: string; key: string; found: Found } | null>(null);
  const found = last?.key === key ? last.found : undefined;
  const view = viewFor(found?.nodes);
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
      if (isDrawn && view !== 'source' && height > 0) {
        heights.set(`${view} ${String(step(now))} ${key}`, Math.round(height));
        tell.current?.({ width: Math.round(now), height: Math.round(height) });
      }
      setWidth((old) => (step(old) === step(now) ? old : now));
    });
  }, [area, isDrawn, view, key]);
  const known = first !== undefined && first > 0 ? first : undefined;
  const name = `${view} ${String(step(width))} ${key}`;

  const how = useRef({ ahead, viewFor });
  useEffect(() => {
    how.current = { ahead, viewFor };
  });
  const isWanted = ahead !== undefined && known === undefined && last?.name !== name;
  useEffect(() => {
    if (!isWanted || view === 'source') return undefined;
    let active = true;
    let stop: (() => void) | undefined;
    const start = async (): Promise<void> => {
      const { findAhead } = await import('./ahead.ts');
      const { current: element } = area;
      const { current } = how;
      if (!active || !element || !current.ahead) return;
      const done = (result: Found, now: number): void => {
        const { height } = result;
        if (height !== undefined) tell.current?.({ width: Math.round(now), height: Math.round(height) });
        // Without the help of the browser, the text in the view would jump. So this place waits for its drawing.
        if (element.getBoundingClientRect().top < 0 && !keepsPlace()) return;
        if (height !== undefined) heights.set(name, Math.round(height));
        setLast({ name: height === undefined ? '' : name, key, found: result });
      };
      stop = findAhead({
        ...current.ahead,
        element,
        text,
        view,
        viewFor: (nodes) => how.current.viewFor(nodes),
        done,
      });
    };
    void start().catch(() => undefined);
    return () => {
      active = false;
      stop?.();
    };
  }, [isWanted, area, view, text, name, key]);

  const mine = last?.name === name ? last.found.height : undefined;
  return {
    height: Math.round(known ?? mine ?? heights.get(name) ?? guess(width, view)),
    view,
    found,
  };
}
