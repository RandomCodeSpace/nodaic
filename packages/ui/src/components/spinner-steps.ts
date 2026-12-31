import { isDim, nextBlink, watchClock } from './clock.ts';
import { lessMotion } from './less-motion.ts';
import { isOff } from './off.ts';

// The steps of all spinners in a page. A CSS animation makes the browser draw 60 pictures a second, also with `steps()`.
// So a spinner has no animation: the clock of the page changes all of them together, two times each second. Nothing runs
// while no spinner is in view, in a page that nobody sees, and with less movement.

const onPage = new Set<Element>();
const inView = new Set<Element>();
let stop: (() => void) | undefined;
let view: IntersectionObserver | undefined;

/** A part that waits below another one is not in use, so nobody sees it. */
const rests = (spinner: Element): boolean => lessMotion(spinner) || isOff(spinner);

function step(): void {
  planSteps();
  if (!stop) return;
  const dim = isDim(Date.now());
  for (const spinner of inView) spinner.toggleAttribute('data-dim', dim && !rests(spinner));
}

function end(): void {
  stop?.();
  stop = undefined;
}

/** After a change of the setting for movement, or of the spinners in view. */
export function planSteps(): void {
  if ([...inView].some((spinner) => !lessMotion(spinner))) {
    stop ??= watchClock(nextBlink, step);
    return;
  }
  end();
  for (const spinner of inView) spinner.removeAttribute('data-dim');
}

function look(entries: readonly IntersectionObserverEntry[]): void {
  for (const { target, isIntersecting } of entries)
    // The report can come after the spinner went away.
    if (isIntersecting && onPage.has(target)) inView.add(target);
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
  onPage.add(spinner);
  own.observe(spinner);
  return () => {
    own.unobserve(spinner);
    onPage.delete(spinner);
    inView.delete(spinner);
    planSteps();
  };
}

/** For a test: the number of spinners that move, and if they move now. */
export function spinnerState(): { inView: number; running: boolean } {
  return { inView: inView.size, running: stop !== undefined };
}
