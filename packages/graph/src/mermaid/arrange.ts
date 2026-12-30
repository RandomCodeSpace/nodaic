// Gives the nodes of a flowchart their places. The layout of a large graph can need some seconds, so it runs in a worker,
// which can stop. A small one is ready in some milliseconds, and loads no worker.
import type { GraphLayout } from '../layout.ts';
import type { GraphDirection, GraphEdge, GraphGroup, GraphItem } from '../types.ts';
import { DiagramError, longest } from './fault.ts';

export interface LayoutJob {
  nodes: readonly GraphItem[];
  edges: readonly GraphEdge[];
  groups: readonly GraphGroup[];
  direction: GraphDirection;
}
export type Placed = GraphLayout<GraphItem, GraphEdge>;

/** With more connections than this, the layout can be too slow for the page. */
const small = 40;
/** The most that the page does itself, if the browser or the application has no worker. */
const possible = 150;

/** The work for the layout. A connection of a group is one for each of its first and last nodes. */
function sizeOf({ nodes, edges, groups }: LayoutJob): number {
  const names = new Set(groups.map(({ id }) => id));
  const wide = edges.filter(({ from, to }) => names.has(from) || names.has(to)).length;
  return Math.max(edges.length + wide * 7, nodes.length / 3);
}

async function inPage({ nodes, edges, groups, direction }: LayoutJob): Promise<Placed> {
  const { layoutGraph } = await import('../layout.ts');
  return layoutGraph(nodes, edges, { groups, direction });
}

let worker: Promise<Worker> | null = null;
let idle: ReturnType<typeof setTimeout> | undefined;

/** The worker says that it is there. If it does not, for example because of a content policy, the page must do it. */
function start(): Promise<Worker> {
  return new Promise((done, fail) => {
    const next = new Worker(new URL('./layout-worker.ts', import.meta.url), { type: 'module' });
    const timer = setTimeout(() => {
      next.terminate();
      fail(new Error('The worker did not start.'));
    }, 5000);
    next.addEventListener(
      'message',
      () => {
        clearTimeout(timer);
        done(next);
      },
      { once: true },
    );
    next.addEventListener(
      'error',
      () => {
        clearTimeout(timer);
        next.terminate();
        fail(new Error('The worker did not start.'));
      },
      { once: true },
    );
  });
}

function stop(): void {
  clearTimeout(idle);
  const old = worker;
  worker = null;
  void old?.then((one) => one.terminate()).catch(() => undefined);
}

async function inWorker(job: LayoutJob, time: number): Promise<Placed | null> {
  clearTimeout(idle);
  let current: Worker;
  try {
    worker ??= start();
    current = await worker;
  } catch {
    // It does not try again for each diagram.
    return null;
  }
  return new Promise((done, fail) => {
    const end = new AbortController();
    const { signal } = end;
    const timer = setTimeout(() => {
      end.abort();
      stop();
      fail(new DiagramError('time', (words) => words.tooSlow(Math.round(time / 1000))));
    }, time);
    current.addEventListener(
      'message',
      ({ data }: MessageEvent<Placed>) => {
        clearTimeout(timer);
        end.abort();
        // A page with no new diagram does not need the memory of the worker.
        idle = setTimeout(stop, 20_000);
        done(data);
      },
      { signal },
    );
    current.addEventListener(
      'error',
      (event) => {
        // A browser can need more memory for the layout than it has. Its own words say nothing to a reader.
        event.preventDefault();
        clearTimeout(timer);
        end.abort();
        stop();
        fail(new DiagramError('limit', (words) => words.noWorker));
      },
      { signal },
    );
    // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker has no origin
    current.postMessage(job);
  });
}

/** One layout at a time: the answer of the worker has no name. */
let last: Promise<unknown> = Promise.resolve();

export async function arrange(job: LayoutJob, time: number = longest): Promise<Placed> {
  const size = sizeOf(job);
  if (size <= small) return inPage(job);
  const run = async (): Promise<Placed> => {
    const placed = typeof Worker === 'undefined' ? null : await inWorker(job, time);
    if (placed) return placed;
    if (size > possible) throw new DiagramError('limit', (words) => words.noWorker);
    return inPage(job);
  };
  const next = last.then(run, run);
  last = next.catch(() => undefined);
  return next;
}
