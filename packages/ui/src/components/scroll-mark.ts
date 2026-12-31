// The mark of a vertical scroll bar: `styles/scroll-bar.css`. It shows while the content moves. One listener for the page.

import { onPage } from './page-events.ts';

/** How long the mark stays after the last step, in milliseconds */
const rest = 600;
/** The least height of the thumb. The mark with its space fills it, so there it moves only with the thumb. */
const least = 28;
/** The mark can be this far from its place, in pixels. Each correction costs a calculation of the styles of the box. */
const near = 1;

let watched = false;

/** The width of a vertical bar, and the zoom of the page at that time. All bars of a page have the same one. */
let bar: { ratio: number; width: number } | undefined;

/** The same as in `scroll-bar.css`. Elsewhere, the browser or the system has a bar of its own. */
const ownBars =
  '(hover: hover) and (pointer: fine) and (forced-colors: none) and (prefers-contrast: no-preference)';

const hasThumb = (): boolean => CSS.supports('selector(::-webkit-scrollbar)');

/** Each bar has the 8 px of `scroll-bar.css`. */
export const hasOwnBars = (): boolean => hasThumb() && matchMedia(ownBars).matches;

/**
 * Gives `--nd-own-bar` to the parent of a box with `overflow: scroll`: the room of the bar of the browser. It is 0 where
 * the bar lies over the content. The first box of the page measures it, and one with a new zoom. The CSS knows the width of
 * the bars of `scroll-bar.css`. TRAP: a new value gives all elements in the parent their styles again, so it is not written
 * without a cause.
 */
export function giveBarWidth(box: HTMLElement | null): void {
  if (!box || hasOwnBars()) return;
  if (bar?.ratio !== devicePixelRatio) {
    const { offsetWidth: all, clientWidth: inside } = box;
    // A hidden box has no size.
    if (all === 0) return;
    bar = { ratio: devicePixelRatio, width: all - inside };
  }
  if (bar.width > 0) box.parentElement?.style.setProperty('--nd-own-bar', `${String(bar.width)}px`);
}

function follow(): (event: Event) => void {
  /** The last place of each part that moved, and of the mark in its thumb */
  const places = new WeakMap<Element, { top: number; at: number }>();
  const moving = new Set<Element>();
  let last = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const stop = (): void => {
    const left = last + rest - performance.now();
    timer = left > 0 ? setTimeout(stop, left) : undefined;
    if (timer !== undefined) return;
    for (const part of moving) part.removeAttribute('data-nd-scrolls');
    moving.clear();
  };

  return ({ target }) => {
    // The bar of the page is the one of `body`.
    const part = target === document ? document.body : target;
    const box = target === document ? document.scrollingElement : target;
    if (!(part instanceof HTMLElement && box instanceof Element)) return;
    // This event comes before all other work of the picture, so the layout is ready and these cost nothing.
    const { clientHeight: view, scrollHeight: all, scrollTop: top } = box;
    const was = places.get(part);
    // It moved only to the side.
    if (all <= view || was?.top === top) return;
    // The thumb goes through the bar with the content. In a short content it is long, and the mark must go through it too.
    const room = (view * view) / all - least;
    const place = Math.min(1, Math.max(0, top / (all - view)));
    const at = room > near ? Math.min(1, (Math.round((place * room) / 2 / near) * 2 * near) / room) : 0;
    if (at !== (was?.at ?? 0))
      part.style.setProperty('--nd-scroll-at', `${String(Math.round(at * 1000) / 10)}%`);
    places.set(part, { top, at });
    if (!moving.has(part)) {
      moving.add(part);
      part.setAttribute('data-nd-scrolls', '');
    }
    last = performance.now();
    timer ??= setTimeout(stop, rest);
  };
}

/** Shows the mark of each bar in the page while its content moves. It does nothing if a different part did it already. */
export function watchScroll(): void {
  // A browser without these rules has a thin bar that is always there.
  if (watched || !hasThumb()) return;
  watched = true;
  const own = matchMedia(ownBars);
  const hear = follow();
  let end: (() => void) | undefined;
  const change = (): void => {
    bar = undefined;
    end?.();
    end = own.matches ? onPage('scroll', hear) : undefined;
  };
  own.addEventListener('change', change);
  change();
  // Without this script, the page shows its mark always.
  document.documentElement.setAttribute('data-nd-bars', '');
}
