// Draws one diagram at a time, so that a page with many of them stays quick.

type Job = () => void | Promise<void>;

const waiting = new Set<Job>();
let working = false;
let scrolled = -Infinity;
let listening = false;

/** The page must stand still for this time, in milliseconds. */
const quiet = 120;
/** A page that never stands still gets its diagrams too. */
const longest = 800;

const onScroll = (): void => {
  scrolled = performance.now();
};

function listen(on: boolean): void {
  if (on === listening) return;
  listening = on;
  // A test takes the page away at its end, and a drawing can still wait for a timer then.
  if (typeof document === 'undefined') return;
  const options = { capture: true, passive: true };
  if (on) document.addEventListener('scroll', onScroll, options);
  else document.removeEventListener('scroll', onScroll, options);
}

export const pause = (time: number): Promise<void> =>
  new Promise((done) => {
    setTimeout(done, time);
  });

async function work(): Promise<void> {
  if (working) return;
  working = true;
  listen(true);
  let since = performance.now();
  while (waiting.size > 0) {
    const now = performance.now();
    const rest = quiet - (now - scrolled);
    if (rest > 0 && now - since < longest) {
      await pause(rest);
      continue;
    }
    const [job] = waiting;
    if (!job) break;
    waiting.delete(job);
    try {
      await job();
    } catch {
      // Each job tells its own fault.
    }
    // The page can answer to a key or a press before the next one.
    await pause(0);
    since = performance.now();
  }
  listen(false);
  working = false;
}

/** A diagram near the view draws, or waits for it. */
export const isWorking = (): boolean => working;

let tellWork: (() => void) | undefined;
/** Runs when a diagram near the view comes. */
export function onWork(tell: () => void): void {
  tellWork = tell;
}

/** Runs the job after the ones before it. The result takes it out of the queue, if it did not start. */
export function enqueue(job: Job): () => void {
  waiting.add(job);
  tellWork?.();
  void work();
  return () => {
    waiting.delete(job);
  };
}
