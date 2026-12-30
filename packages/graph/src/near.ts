// One observer for all charts and diagrams of a page: which ones are near the view, how large they are, and the look.

/** Drawings closer than this to the view are ready before the user comes to them. */
const margin = '600px';

// Each shared observer comes from a function that has no element: the browser keeps all values of the function in which a
// callback stands. An observer made in `watchNear` would hold its first element, and the page around it, for ever.

type Tell = () => void;

let near: IntersectionObserver | undefined;
const watched = new WeakMap<Element, (isNear: boolean) => void>();

function makeNear(): IntersectionObserver {
  // Newer browsers use `scrollMargin` for a part of the page that scrolls.
  const options: IntersectionObserverInit & { scrollMargin: string } = {
    rootMargin: margin,
    scrollMargin: margin,
  };
  return new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) watched.get(target)?.(isIntersecting);
  }, options);
}

export function watchNear(element: Element, tell: (isNear: boolean) => void): Tell {
  near ??= makeNear();
  watched.set(element, tell);
  near.observe(element);
  return () => {
    watched.delete(element);
    near?.unobserve(element);
  };
}

type TellSize = (width: number, height: number) => void;
let sizes: ResizeObserver | undefined;
const sized = new WeakMap<Element, Set<TellSize>>();

function makeSizes(): ResizeObserver {
  return new ResizeObserver((entries) => {
    // React can run waiting effects inside this callback, and an effect that watches a new element is then too late for
    // the frame: the browser reports an error to the page. So the parts hear it in the next frame.
    for (const { target, contentRect } of entries) lastSizes.set(target, contentRect.width);
    const now = entries.map(({ target, contentRect }) => ({
      contentRect,
      all: sized.get(target),
      // Somebody who comes until then gets the next size: this one can be from before a drawing.
      tells: [...(sized.get(target) ?? [])],
    }));
    requestAnimationFrame(() => {
      for (const { contentRect, all, tells } of now)
        for (const each of tells) if (all?.has(each)) each(contentRect.width, contentRect.height);
    });
  });
}

/**
 * Call it in a layout effect. React can run a late effect inside the callback of a different observer. The new element is too
 * late for the frame there, and the browser reports an error to the page.
 */
export function watchSize(element: Element, tell: TellSize): Tell {
  sizes ??= makeSizes();
  const all = sized.get(element) ?? new Set();
  sized.set(element, all.add(tell));
  // It also tells the size to somebody who comes later.
  sizes.unobserve(element);
  sizes.observe(element);
  return () => {
    all.delete(tell);
    if (all.size === 0) sizes?.unobserve(element);
  };
}

/** The last size that the observer told, without a question to the browser. */
const lastSizes = new WeakMap<Element, number>();
export const lastWidth = (element: Element | null): number | undefined =>
  element ? lastSizes.get(element) : undefined;

/** What a drawing needs to know about its place. */
export interface Stand {
  width: number;
  /** The width with its part of a pixel, for a limit that the CSS has too. */
  exact: number;
  height: number;
  rtl: boolean;
  /** The size of the letters of the page. */
  rem: number;
}
type TellStand = (stand: Stand) => void;
let stands: ResizeObserver | undefined;
const standing = new WeakMap<Element, TellStand>();

function makeStands(): ResizeObserver {
  return new ResizeObserver((entries) => {
    // All questions come before the first change, so that they cost no second layout.
    const rem = remOfPage();
    const now = entries.map(({ target, contentRect: { width, height } }) => ({
      tell: standing.get(target),
      stand: {
        width: Math.round(width),
        exact: width,
        height: Math.round(height),
        rtl: getComputedStyle(target).direction === 'rtl',
        rem,
      },
    }));
    for (const { tell, stand } of now) tell?.(stand);
  });
}

/**
 * Tells the size in the same frame: the first message comes after the layout of the first picture, and before a person sees
 * it. So nobody has to ask, and a question in the first render makes the browser do the complete layout for each part.
 *
 * `tell` may only change what gives no other size to an element, for example the attributes of a drawing. A change of a size
 * or of a React state here makes the browser report "ResizeObserver loop" to the page. For these, there is `watchSize`.
 * Call it in a layout effect too.
 */
export function watchStand(element: Element, tell: TellStand): Tell {
  stands ??= makeStands();
  standing.set(element, tell);
  stands.observe(element);
  return () => {
    standing.delete(element);
    stands?.unobserve(element);
  };
}

/** Nothing scrolls for this time, in milliseconds: then the person reads. */
const quiet = 150;

interface Waiting {
  /** The part comes near the view, for example to load its code. */
  onNear: Tell;
  start: Tell;
  isNear: boolean;
  /** When something around it scrolled the last time. */
  scrolled: number;
}
const waiting = new Map<Element, Waiting>();
let soon: IntersectionObserver | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;

function startQuiet(): void {
  clearTimeout(timer);
  timer = undefined;
  const now = performance.now();
  let next = Infinity;
  for (const [element, one] of waiting) {
    if (!one.isNear) continue;
    const rest = one.scrolled + quiet - now;
    if (rest > 0) next = Math.min(next, rest);
    else {
      forget(element);
      one.start();
    }
  }
  if (next < Infinity) timer = setTimeout(startQuiet, next);
}

const onScroll = ({ target }: Event): void => {
  const now = performance.now();
  // A list that scrolls beside the part does not count.
  if (target instanceof Node)
    for (const [element, one] of waiting) if (target.contains(element)) one.scrolled = now;
};

function forget(element: Element): void {
  waiting.delete(element);
  soon?.unobserve(element);
  if (waiting.size > 0) return;
  window.removeEventListener('scroll', onScroll, { capture: true });
  clearTimeout(timer);
  timer = undefined;
}

function makeSoon(): IntersectionObserver {
  // Newer browsers use `scrollMargin` for a part of the page that scrolls.
  const options: IntersectionObserverInit & { scrollMargin: string } = {
    rootMargin: '200px',
    scrollMargin: '200px',
  };
  return new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const one = waiting.get(target);
      if (!one) continue;
      one.isNear = isIntersecting;
      if (isIntersecting) one.onNear();
    }
    timer ??= setTimeout(startQuiet, quiet);
  }, options);
}

/**
 * Starts a part when a person can see it and nothing around it scrolls. What only goes past is never started. All parts of
 * the page share one listener and one observer, and there are none while no part waits.
 */
export function watchQuiet(element: Element, onNear: Tell, start: Tell): Tell {
  soon ??= makeSoon();
  if (waiting.size === 0) window.addEventListener('scroll', onScroll, { capture: true, passive: true });
  waiting.set(element, { onNear, start, isNear: false, scrolled: performance.now() });
  soon.observe(element);
  return () => {
    if (waiting.has(element)) forget(element);
  };
}

/** The size of the letters of the page, for a limit that the CSS has in rem. */
export const remOfPage = (): number =>
  Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

const looks = new Set<Tell>();
let look = 0;
let stopLook: Tell | undefined;

function change(): void {
  look += 1;
  for (const tell of looks) tell();
}

function startLook(): Tell {
  const observer = new MutationObserver(change);
  observer.observe(document.documentElement, {
    subtree: true,
    attributeFilter: ['data-nd-look', 'data-nd-scheme', 'lang'],
  });
  const modes = ['(prefers-color-scheme: dark)', '(forced-colors: active)'].map((query) => matchMedia(query));
  for (const mode of modes) mode.addEventListener('change', change);
  return () => {
    observer.disconnect();
    for (const mode of modes) mode.removeEventListener('change', change);
  };
}

/** For `useSyncExternalStore`: a new number after each change of the look, the scheme or the language. */
export const lookOfPage = {
  subscribe: (tell: Tell): Tell => {
    looks.add(tell);
    stopLook ??= startLook();
    return () => {
      looks.delete(tell);
      if (looks.size > 0) return;
      stopLook?.();
      stopLook = undefined;
    };
  },
  current: (): number => look,
};
