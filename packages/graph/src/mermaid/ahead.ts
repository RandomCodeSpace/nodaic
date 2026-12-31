// Finds the heights of the diagrams that are far from the view, one after the other, while the page has nothing to do.
// A far diagram is only measured: its drawing is not in the page and not in the memory. The code of this file comes only
// with the property `ahead`.
import { load as loadKind, parse, render } from 'pele/lazy';
import { isVertical } from '../geometry.ts';
import type { GraphSize } from '../types.ts';
import { arrange } from './arrange.ts';
import { renderText } from './draw.ts';
import type { MermaidLimits } from './fault.ts';
import { flowHeight, heightOf, needsTurn, pageHeight, sizeOf, stepped } from './plan.ts';
import { kindIn } from './load.ts';
import { isWorking, onWork, pause } from './queue.ts';

/** How a part shows its drawing. `page`: as wide as it is, and a wide one scrolls. */
export type AheadView = 'page' | 'picture' | 'live';

export interface Found {
  /** The title of the diagram, if the text has one. */
  label: string | undefined;
  /** The number of steps of a flowchart. */
  nodes: number | undefined;
  /** Not there if this diagram has a different view than the one that the part thinks. */
  height: number | undefined;
}

export interface AheadJob {
  element: HTMLElement;
  text: string;
  limits: Required<MermaidLimits>;
  /** The part shows the title above the drawing. */
  bare: boolean;
  view: AheadView;
  /** The view for a flowchart with this number of steps. */
  viewFor: (nodes: number) => string;
  done: (found: Found, width: number) => void;
  /** The text is wrong. */
  fail: (error: unknown) => void;
}

/** After an action of the person, the page has this time for itself, in milliseconds. */
const quiet = 250;
/** The time that the browser must have before the next picture. A step needs less than this for most diagrams. */
const free = 5;
/** Something that always moves leaves less. After this time, a shorter moment is enough, in milliseconds. */
const enough = 500;
/** A longer text can need more than 50 ms in one step. It is drawn when it is near. */
const longText = 6000;
/** The longest layout of a far diagram, in milliseconds. */
const patience = 3000;
const longestStep = 40;

const waiting = new Set<AheadJob>();
let working = false;
let acted = -Infinity;
let ownMove = -Infinity;
let current: { job: AheadJob; stop: AbortController } | undefined;
/** Milliseconds for one character on this computer. */
let pace = 0;

const actions = ['scroll', 'wheel', 'touchstart', 'touchmove', 'pointerdown', 'keydown', 'input'] as const;
const onAction = (event: Event): void => {
  const now = performance.now();
  // A new height above the view makes the browser scroll, so that the text stays in its place. That is nobody's action.
  if (event.type === 'scroll' && now < ownMove) return;
  acted = now;
};

function listen(on: boolean): void {
  const options = { capture: true, passive: true };
  for (const name of actions)
    if (on) document.addEventListener(name, onAction, options);
    else document.removeEventListener(name, onAction, options);
}

const shown = (): Promise<void> =>
  new Promise((done) => {
    const tell = (): void => {
      // The person comes back, and does something first.
      acted = performance.now();
      done();
    };
    document.addEventListener('visibilitychange', tell, { once: true });
  });

/** Some browsers never say that they have time, for example Chromium on a computer without a screen. */
let saysIdle = typeof requestIdleCallback === 'function';

/** The browser has some time. Safari does not say it, but a timer that comes late shows that the page works. */
async function idle(): Promise<void> {
  const start = performance.now();
  if (saysIdle && typeof requestIdleCallback === 'function') {
    const said = await new Promise<boolean>((done) => {
      const ask = (deadline: IdleDeadline): void => {
        if (deadline.didTimeout) done(false);
        else if (deadline.timeRemaining() >= free || performance.now() - start > enough) done(true);
        else requestIdleCallback(ask, { timeout: enough });
      };
      requestIdleCallback(ask, { timeout: enough });
    });
    if (said) return;
    saysIdle = false;
  }
  // The timers of a computer can be 16 ms late without any work.
  const [time, late] = [50, 30];
  for (;;) {
    const from = performance.now();
    await pause(time);
    if (performance.now() - from < time + late || from - start > enough * 4) return;
  }
}

/** A test takes the page away at its end, and this work can still wait for a timer then. */
const isGone = (): boolean => typeof document === 'undefined';

async function calm(signal?: AbortSignal): Promise<void> {
  for (;;) {
    if (isGone()) current?.stop.abort();
    signal?.throwIfAborted();
    if (isGone() || waiting.size === 0) return;
    const rest = quiet - (performance.now() - acted);
    if (document.hidden) await shown();
    else if (isWorking()) await pause(quiet / 2);
    else if (rest > 0) await pause(rest);
    else {
      await idle();
      // The person can act while the page waits.
      if (!isGone() && !document.hidden && !isWorking() && performance.now() - acted >= quiet) {
        signal?.throwIfAborted();
        return;
      }
    }
  }
}

/** Waits for this work. If it took a frame or more, the page has its turn before the next step. */
async function then<Result>(task: Promise<Result>, signal: AbortSignal): Promise<Result> {
  const start = performance.now();
  const result = await task;
  if (performance.now() - start > 16) await calm(signal);
  else signal.throwIfAborted();
  return result;
}

/** How far a diagram is from the window, in pixels. */
function distance({ element }: AheadJob): number {
  const { top, bottom } = element.getBoundingClientRect();
  return Math.max(0, top - innerHeight, -bottom);
}

function nearest(): AheadJob | undefined {
  let [best, least]: [AheadJob | undefined, number] = [undefined, Infinity];
  for (const job of waiting) {
    const far = distance(job);
    if (far < least) [best, least] = [job, far];
  }
  return best;
}

/** What is not possible for a far diagram. It is no fault of its text. */
const later = Symbol('later');

async function measure(job: AheadJob, signal: AbortSignal): Promise<Found | typeof later> {
  const { text, limits, bare, view, viewFor, element } = job;
  if (text.length > limits.text) return later;
  const kind = kindIn(text);
  const width = element.clientWidth;
  if (width < 1) return later;
  if (kind === 'flowchart') {
    const { parseFlowchart, readingJob, turnedItems, withPlaces } = await then(
      import('./flowchart.ts'),
      signal,
    );
    const items = parseFlowchart(text, limits);
    const { nodes, direction, label } = items;
    const found = { label, nodes: nodes.length };
    if (view !== 'page' && viewFor(nodes.length) !== view) return { ...found, height: undefined };
    try {
      const isPage = view === 'page';
      const room = isPage ? width : stepped(width);
      const sizeFor = async (each: typeof items): Promise<GraphSize> => {
        const placed = await then(arrange(readingJob(each), { signal, time: patience }), signal);
        return sizeOf(withPlaces(each, each.direction, placed));
      };
      const own = await sizeFor(items);
      const turned = needsTurn(own, isVertical(direction), stepped(width), isPage)
        ? await sizeFor(turnedItems(items))
        : undefined;
      return { ...found, height: flowHeight(own, turned, room, isPage) };
    } catch (error) {
      if (signal.aborted) throw error;
      return later;
    }
  }
  if (text.length > longText || pace * text.length > longestStep) return later;
  try {
    await then(loadKind(kind), signal);
  } catch (error) {
    if (signal.aborted) throw error;
    return later;
  }
  const start = performance.now();
  const { label, width: across, height } = renderText(text, { parse, render }, { limits, bare });
  // The first diagram of a kind needs longer, so one number does not decide.
  pace = pace * 0.7 + ((performance.now() - start) / Math.max(text.length, 500)) * 0.3;
  return {
    label,
    nodes: undefined,
    height:
      view === 'page'
        ? pageHeight({ width: across, height }, width)
        : heightOf({ width: across, height }, stepped(width)),
  };
}

async function work(): Promise<void> {
  if (working) return;
  working = true;
  // The page starts first.
  acted = performance.now();
  listen(true);
  while (waiting.size > 0) {
    await calm();
    if (isGone()) break;
    const job = nearest();
    if (!job) break;
    const stop = new AbortController();
    current = { job, stop };
    try {
      const found = await then(measure(job, stop.signal), stop.signal);
      waiting.delete(job);
      ownMove = performance.now() + 100;
      if (found !== later) job.done(found, job.element.clientWidth);
    } catch (error) {
      // A diagram that is near stopped it. If its part is still there, it comes again.
      if (!stop.signal.aborted && !isGone()) {
        waiting.delete(job);
        job.fail(error);
      }
    }
    current = undefined;
  }
  if (!isGone()) listen(false);
  working = false;
}

onWork(() => current?.stop.abort());

/** The result takes the diagram out of the queue. */
export function findAhead(job: AheadJob): () => void {
  waiting.add(job);
  void work();
  return () => {
    waiting.delete(job);
    if (current?.job === job) current.stop.abort();
  };
}
