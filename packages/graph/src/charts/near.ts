// One observer for all charts of a page: which ones are near the view, how large they are, and the look.

/** Charts closer than this to the view are ready before the user comes to them. */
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

let sizes: ResizeObserver | undefined;
const sized = new WeakMap<Element, (width: number, height: number) => void>();

export function watchSize(element: Element, tell: (width: number, height: number) => void): Tell {
  sizes ??= new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) sized.get(target)?.(contentRect.width, contentRect.height);
  });
  sized.set(element, tell);
  sizes.observe(element);
  return () => {
    sized.delete(element);
    sizes?.unobserve(element);
  };
}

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
