import { watchClock } from './clock.ts';
import { lessMotion } from './less-motion.ts';

// The steps of all spinners in a page. A CSS animation makes the browser draw 60 pictures a second, also with `steps()`.
// So a spinner has no animation: the clock of the page gives all of them their next step, three times a second. Nothing
// runs while no spinner is in view, in a page that nobody sees, and with less movement.

/** The spinner has four places, and its light goes around them. */
const places = 4;
/** In milliseconds. The last step is the full second, where the times change too. */
const moments = [333, 667, 1000];

const inView = new Set<Element>();
let place = 0;
let stop: (() => void) | undefined;
let view: IntersectionObserver | undefined;

function nextStep(now: number): number {
  const part = now % 1000;
  return now - part + (moments.find((moment) => moment > part) ?? 1000);
}

function step(): void {
  place = (place + 1) % places;
  let moved = false;
  for (const spinner of inView) {
    if (lessMotion(spinner)) continue;
    moved = true;
    // A part that waits below another one is not in use, so nobody sees it.
    if (!spinner.closest('[inert]')) spinner.setAttribute('data-step', String(place));
  }
  if (!moved) end();
}

function end(): void {
  stop?.();
  stop = undefined;
}

/** After a change of the setting for movement, or of the spinners in view. */
export function planSteps(): void {
  if (inView.size === 0) end();
  else stop ??= watchClock(nextStep, step);
}

function look(entries: readonly IntersectionObserverEntry[]): void {
  for (const { target, isIntersecting } of entries)
    if (isIntersecting) inView.add(target);
    else inView.delete(target);
  planSteps();
}

/** Moves this spinner while it is in view. Returns how to stop. */
export function moveSpinner(spinner: Element): () => void {
  if (!view) {
    view = new IntersectionObserver(look);
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', planSteps);
    new MutationObserver(planSteps).observe(document.documentElement, {
      attributeFilter: ['data-nd-motion'],
    });
  }
  const own = view;
  own.observe(spinner);
  return () => {
    own.unobserve(spinner);
    inView.delete(spinner);
    planSteps();
  };
}

/** For a test: the number of spinners that move, and if they move now. */
export function spinnerState(): { inView: number; running: boolean } {
  return { inView: inView.size, running: stop !== undefined };
}
