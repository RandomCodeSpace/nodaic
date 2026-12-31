// The marks of running work with `data-nd-motion="steps"`, for a remote desktop. A CSS animation makes the browser draw a
// picture 60 times in each second, also if its mark changes only five times. So all marks stand still there, and one timer
// for the page moves them on together. Without this script, they still move in the steps of their CSS.

/** The time between two changes, in milliseconds. The three points of a `Spinner` are one third of 1.2 s apart. */
const beat = 400;
const steps = 'steps';

const pages = new WeakSet<Document>();
const marks = new Set<CSSAnimation>();
let timer: ReturnType<typeof setInterval> | undefined;

function elementOf({ effect }: Animation): Element | null {
  return effect instanceof KeyframeEffect ? effect.target : null;
}

const inSteps = (element: Element): boolean =>
  element.closest('[data-nd-motion]')?.getAttribute('data-nd-motion') === steps;

function take(animation: Animation): void {
  const element = elementOf(animation);
  if (
    !(animation instanceof CSSAnimation) ||
    marks.has(animation) ||
    !animation.animationName.startsWith('nd-') ||
    animation.effect?.getTiming().iterations !== Infinity ||
    !element ||
    !inSteps(element)
  )
    return;
  animation.pause();
  marks.add(animation);
  timer ??= setInterval(move, beat);
}

function move(): void {
  for (const mark of marks) {
    const element = elementOf(mark);
    // The part is gone, or its CSS has no movement now.
    if (!element?.isConnected || mark.playState === 'idle') marks.delete(mark);
    else if (inSteps(element)) mark.currentTime = Number(mark.currentTime ?? 0) + beat;
    else {
      // The person wants the complete movement now.
      marks.delete(mark);
      mark.play();
    }
  }
  if (marks.size > 0) return;
  clearInterval(timer);
  timer = undefined;
}

/** It does nothing if a different part did it already. */
export function watchMarks(page: Document = document): void {
  if (pages.has(page) || typeof CSSAnimation !== 'function') return;
  pages.add(page);
  page.addEventListener(
    'animationstart',
    ({ target, animationName }) => {
      if (!animationName.startsWith('nd-') || !(target instanceof Element) || !inSteps(target)) return;
      // The mark can be a `::after` of the element.
      for (const animation of target.getAnimations({ subtree: true })) take(animation);
    },
    { capture: true, passive: true },
  );
  if (page.querySelector(`[data-nd-motion='${steps}']`)) for (const each of page.getAnimations()) take(each);
}

/** For a test: the number of marks that the timer moves, and if it runs. */
export function beatState(): { marks: number; running: boolean } {
  return { marks: marks.size, running: timer !== undefined };
}
