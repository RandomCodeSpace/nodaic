// The mark of a vertical scroll bar: `styles/scroll-bar.css`. It shows while a person moves the content, and not when a script
// does. All boxes of the page share the listeners.

import { onPage, onPageAll } from './page-events.ts';

/** How long the mark stays after the last step, in milliseconds */
const rest = 600;
/** When the bar itself comes back after the last step, in milliseconds */
const back = 200;
/** How long after a turn of the wheel or a key a first step is still of a person, in milliseconds */
const soon = 500;
/** The least height of the thumb. The mark with its space fills it, so there it moves only with the thumb. */
const least = 28;
/** The space above and below the mark, and beside it in the bar */
const space = 10;
const beside = 3;
/** The width of a bar in `scroll-bar.css` */
const wide = 8;

let watched = false;

/** The width of a vertical bar, and the zoom of the page at that time. All bars of a page have the same one. */
let bar: { ratio: number; width: number } | undefined;

/** The same as in `scroll-bar.css`. Elsewhere, the browser or the system has a bar of its own. */
const ownBars =
  '(hover: hover) and (pointer: fine) and (forced-colors: none) and (prefers-contrast: no-preference)';

/** The bar of the page is the one of `body`, but another element scrolls. */
const boxOf = (part: HTMLElement): Element =>
  part === document.body ? (document.scrollingElement ?? part) : part;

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

declare global {
  /** TypeScript does not know it yet. */
  interface Window {
    ScrollTimeline?: new (options: { source: Element; axis: 'block' }) => AnimationTimeline;
  }
}

/** A box that moves, and its mark */
interface Moving {
  /** It says `data-nd-scrolls="now"`: a border is in place of its bar. */
  isAway?: boolean;
  /** The last height of the box */
  view: number;
  /** The place of the mark in the thumb, from 0 to 1 */
  at: number;
  /** Puts the mark in the bar, in the next picture. */
  put: () => void;
  /** The place of the reader, from 0 to 1 */
  goTo: (place: number) => void;
  end: () => void;
}

/** The marks that nobody uses now. TRAP: a new element in the page of a long conversation costs Safari 150 ms, so they stay. */
const free: HTMLElement[] = [];

function createFrame(): HTMLElement {
  const frame = document.createElement('i');
  const ink = document.createElement('i');
  frame.className = 'nd-bar-mark nd';
  ink.className = 'nd-bar-mark-ink nd';
  frame.setAttribute('aria-hidden', 'true');
  frame.popover = 'manual';
  frame.append(ink);
  // An application can change the complete body.
  document.documentElement.append(frame);
  return frame;
}

/**
 * The mark lies over the bar in the top layer, and the browser moves it together with the content. If the script moves it, or a
 * picture in the thumb, each step draws all of the box two times: for the content, and then for the mark.
 */
function markOf(box: HTMLElement): Moving {
  const frame = free.pop() ?? createFrame();
  let movement: Animation | undefined;
  let place = 0;
  const show = (all: DOMRectReadOnly, seen: DOMRectReadOnly): void => {
    const { clientLeft, clientTop, clientWidth, clientHeight } = box;
    const { color, direction } = getComputedStyle(box);
    // From right to left, the bar is at the left, and `clientLeft` has its width too.
    const left = clientLeft + (direction === 'rtl' ? -wide : clientWidth);
    const start = all.top + clientTop + space;
    // What is around the box can cut the bar.
    const top = Math.max(start, seen.top);
    const height = Math.min(start + clientHeight - 2 * space, seen.bottom) - top;
    if (height <= 0) return;
    const { style } = frame;
    style.left = `${String(all.left + left + beside)}px`;
    style.top = `${String(top)}px`;
    style.height = `${String(height)}px`;
    style.setProperty('--nd-bar-color', color);
    movement?.cancel();
    movement = frame.firstElementChild?.animate(
      // Only this movement shows it, so it goes away together with its box.
      [0, clientHeight - least].map((at) => ({
        opacity: 1,
        transform: `translateY(${String(start - top + at)}px)`,
      })),
      {
        fill: 'both',
        // Between two pixels, the mark would be soft.
        easing: `steps(${String(Math.max(1, clientHeight - least))})`,
        ...(window.ScrollTimeline
          ? { timeline: new window.ScrollTimeline({ source: box, axis: 'block' }) }
          : { duration: 1 }),
      },
    );
    if (movement && !window.ScrollTimeline) {
      movement.pause();
      movement.currentTime = place;
    }
    if (!frame.matches(':popover-open')) frame.showPopover();
  };
  // It says what a person sees of the box, and it costs no layout. TRAP: one that stays costs Safari 90 ms in each picture of
  // a long conversation.
  const watcher = new IntersectionObserver(([entry]) => {
    watcher.disconnect();
    if (entry?.isIntersecting) show(entry.boundingClientRect, entry.intersectionRect);
  });
  return {
    view: 0,
    at: 0,
    put: () => watcher.observe(box),
    goTo: (next) => {
      place = next;
      if (movement && !window.ScrollTimeline) movement.currentTime = next;
    },
    end: () => {
      watcher.disconnect();
      movement?.cancel();
      if (frame.matches(':popover-open')) frame.hidePopover();
      free.push(frame);
    },
  };
}

const nothing = (): void => undefined;
/** The bar of the page is above all elements of it, so its mark is a picture in the thumb, and the script moves it. */
const markOfPage = (): Moving => ({ view: 0, at: 0, put: nothing, goTo: nothing, end: nothing });

/** The mark in the thumb. A person sees it below a pointer, and in the bar of the page while it moves. */
function setPicture(part: HTMLElement, at: number): void {
  const next = `${String(Math.round(at * 200) / 2)}%`;
  if (part.style.getPropertyValue('--nd-scroll-at') !== next) part.style.setProperty('--nd-scroll-at', next);
}

/** The part whose bar a person pulls */
let held: Element | undefined;
/** When a person last did something that scrolls */
let acted = -Infinity;

/** The bar must stay while a person has it. No event says when they let it go, but the next one of the pointer does. */
function hold({ target, offsetX }: PointerEvent): void {
  held = undefined;
  if (!(target instanceof HTMLElement) || (offsetX >= 0 && offsetX < target.clientWidth)) return;
  held = target;
  const end = onPageAll(['wheel', 'keydown', 'pointermove'], (next) => {
    if (next instanceof PointerEvent && next.buttons > 0) return;
    held = undefined;
    end();
  });
}

/** A key that scrolls, and that writes nothing */
const scrolls = ({ key, target }: KeyboardEvent): boolean =>
  /^(?:Page|Arrow|Home$|End$| $)/.test(key) &&
  !(target instanceof Element && target.matches('input, textarea, [contenteditable]'));

function act(event: PointerEvent | KeyboardEvent | WheelEvent): void {
  if (event instanceof PointerEvent) hold(event);
  else if (event instanceof WheelEvent || scrolls(event)) acted = performance.now();
}

function follow(): (event: Event) => void {
  /** The last place of each part that moved */
  const tops = new WeakMap<Element, number>();
  const moving = new Map<HTMLElement, Moving>();
  let last = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** The boxes that a border makes wider, for example one of two equal parts in a line. They keep their bar. */
  const fixed = new WeakSet<Element>();

  /** The rule for `now` is in `base.css`. */
  const say = (part: HTMLElement, one: Moving, isAway: boolean): void => {
    if (one.isAway === isAway) return;
    const { offsetWidth, clientWidth } = part;
    one.isAway = isAway;
    part.setAttribute('data-nd-scrolls', isAway ? 'now' : '');
    // The browser needs this layout for the next picture, so it costs nothing more.
    if (!isAway || (part.offsetWidth === offsetWidth && part.clientWidth === clientWidth)) return;
    fixed.add(part);
    say(part, one, false);
  };
  const end = (part: HTMLElement): void => {
    moving.get(part)?.end();
    moving.delete(part);
    part.removeAttribute('data-nd-scrolls');
  };
  const stop = (): void => {
    const since = performance.now() - last;
    timer = since < rest ? setTimeout(stop, (since < back ? back : rest) - since) : undefined;
    if (since < back) return;
    if (since < rest) {
      for (const [part, one] of moving) say(part, one, false);
      return;
    }
    for (const [part, { at }] of moving) {
      end(part);
      setPicture(part, at);
    }
  };

  return ({ target }) => {
    const isPage = target === document;
    const part = isPage ? document.body : target;
    if (!(part instanceof HTMLElement)) return;
    const box = boxOf(part);
    // This event comes before all other work of the picture, so the layout is ready and these cost nothing.
    const { clientHeight: view, clientWidth, scrollHeight: all, scrollTop: top } = box;
    const was = tops.get(part);
    // Without a change, it moved only to the side.
    if (was === top) return;
    tops.set(part, top);
    if (all <= view) return;
    const time = performance.now();
    const room = (isPage ? innerWidth : part.offsetWidth) - clientWidth;
    let one = moving.get(part);
    if (!one) {
      // The part has no bar, or a script moves it: a new line at the end, or a conversation that comes back.
      if (room < wide || (part !== held && time - acted > soon)) return;
      // Their places are different now.
      for (const other of moving.keys()) if (!other.isConnected || part.contains(other)) end(other);
      one = isPage ? markOfPage() : markOf(part);
      moving.set(part, one);
    }
    // A box with a border of its own keeps its bar too.
    say(part, one, !isPage && part !== held && room === wide && !fixed.has(part));
    if (one.view !== view) {
      one.view = view;
      one.put();
    }
    const place = Math.min(1, Math.max(0, top / (all - view)));
    one.goTo(place);
    // The thumb goes through the bar with the content. In a short content it is long, and the mark goes through it too.
    const way = (view * view) / all - least;
    one.at = way > 1 ? place : 0;
    if (isPage) setPicture(part, one.at);
    last = time;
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
    const stops = own.matches
      ? [onPage('scroll', hear), onPageAll(['wheel', 'keydown', 'pointerdown'], act, 'first')]
      : [];
    end = () => {
      for (const stop of stops) stop();
    };
    if (own.matches && free.length === 0) free.push(createFrame());
  };
  own.addEventListener('change', change);
  change();
  // Without this script, the page shows its mark always.
  document.documentElement.setAttribute('data-nd-bars', '');
}
