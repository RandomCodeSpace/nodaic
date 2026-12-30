// One observer for all charts and diagrams of a page: which ones are near the view, how large they are, and the look.

/** Drawings closer than this to the view are ready before the user comes to them. */
const margin = '600px';

type Tell = () => void;

let near: IntersectionObserver | undefined;
const watched = new WeakMap<Element, (isNear: boolean) => void>();

export function watchNear(element: Element, tell: (isNear: boolean) => void): Tell {
  // Newer browsers use `scrollMargin` for a part of the page that scrolls.
  const options: IntersectionObserverInit & { scrollMargin: string } = {
    rootMargin: margin,
    scrollMargin: margin,
  };
  near ??= new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) watched.get(target)?.(isIntersecting);
  }, options);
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

export function watchSize(element: Element, tell: TellSize): Tell {
  sizes ??= new ResizeObserver((entries) => {
    // React can run waiting effects inside this callback, and an effect that watches a new element is then too late for
    // the frame: the browser reports an error to the page. So the parts hear it in the next frame.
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
