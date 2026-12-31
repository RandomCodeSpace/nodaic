// A head or a foot stands beside a box that scrolls. The browser tells one time when content comes behind it, so a scroll
// runs no script.

import type { EdgeSide } from './use-edge.ts';

function scrolls(box: Element): boolean {
  return !/^(visible|clip)$/.test(getComputedStyle(box).overflowY);
}

function hasRoom(part: Element): boolean {
  return part.getBoundingClientRect().height > 1;
}

/** The first or the last part that takes room. */
function partAt(side: EdgeSide, box: Element): Element | undefined {
  const parts = [...box.children];
  return side === 'top' ? parts.find(hasRoom) : parts.findLast(hasRoom);
}

/**
 * The boxes that can have content behind the bar: the box itself, and one in its content that scrolls in its place, for
 * example a long list that fills a panel. `path` gets each element between them.
 */
function boxesIn(side: EdgeSide, outer: Element, path: Set<Element>): Element[] {
  const found = scrolls(outer) ? [outer] : [];
  let box: Element | undefined = outer;
  for (let depth = 0; box && depth < 7; depth++) {
    path.add(box);
    box = partAt(side, box);
    if (box && /^(auto|scroll)$/.test(getComputedStyle(box).overflowY)) {
      path.add(box);
      return [...found, box];
    }
  }
  return found;
}

interface Watch {
  box: Element;
  part: Element | undefined;
  height: number;
  over: boolean;
  look: () => void;
  stop: () => void;
}

function watch(side: EdgeSide, box: Element, tell: () => void): Watch {
  const part = partAt(side, box);
  const height = part?.getBoundingClientRect().height ?? 0;
  const own: Watch = { box, part, height, over: false, look: () => undefined, stop: () => undefined };
  const set = (over: boolean): void => {
    if (own.over === over) return;
    own.over = over;
    tell();
  };
  if (part) {
    // The room of the observer is all that is before the box, or all after it. The part comes into this room with the first
    // step of a scroll, and it stays there, also after a large step. The browser rounds the room to a whole pixel, so 1 px
    // of the part can be in it at rest.
    const far = '10000000px';
    const least = Math.min(1, 2 / height);
    const observer = new IntersectionObserver(
      (entries) => {
        const last = entries.at(-1);
        set(last !== undefined && last.isIntersecting && last.intersectionRatio >= least);
      },
      {
        root: box,
        rootMargin: side === 'top' ? `${far} ${far} -100% ${far}` : `-100% ${far} ${far} ${far}`,
        threshold: least,
      },
    );
    observer.observe(part);
    own.stop = () => observer.disconnect();
  } else {
    // An observer cannot see a text without an element.
    own.look = () => {
      const { scrollTop: before, scrollHeight, clientHeight } = box;
      set((side === 'top' ? before : scrollHeight - clientHeight - before) >= 2);
    };
    box.addEventListener('scroll', own.look, { passive: true });
    own.stop = () => box.removeEventListener('scroll', own.look);
    own.look();
  }
  return own;
}

/** What each bar asks after a change of the page. */
const checks = new Set<(changes: readonly MutationRecord[]) => void>();
let page: MutationObserver | undefined;

/** In a function without an argument, or the observer would hold the first bar as long as there is another one. */
function watchPage(): void {
  if (page) return;
  page = new MutationObserver((changes) => {
    for (const each of checks) each(changes);
  });
  page.observe(document.body, { childList: true, subtree: true });
}

/** One observer for all bars. A box can come, change or go without a new picture of the bar. */
function onPageChange(check: (changes: readonly MutationRecord[]) => void): () => void {
  checks.add(check);
  watchPage();
  return () => {
    checks.delete(check);
    if (checks.size > 0) return;
    page?.disconnect();
    page = undefined;
  };
}

/** The edge is only as wide as what is behind the bar, so that a different column below the same bar stays clear. */
function place(bar: HTMLElement, side: 'left' | 'right', space: number): void {
  const name = `--nd-edge-${side}`;
  if (space < 1) bar.style.removeProperty(name);
  else bar.style.setProperty(name, `${String(Math.round(space))}px`);
}

/** Gives `bar` the attribute `data-edge` while one of the boxes has content behind it. */
export function watchBoxes(
  bar: HTMLElement,
  side: EdgeSide,
  boxes: () => readonly Element[],
): { check: () => void; stop: () => void } {
  let given: readonly Element[] = [];
  let path = new Set<Element>();
  let watched: Watch[] = [];
  let planned = 0;
  const tell = (): void => {
    const over = watched.filter((one) => one.over).map(({ box }) => box.getBoundingClientRect());
    bar.toggleAttribute('data-edge', over.length > 0);
    // The edge goes away in its last place.
    if (over.length === 0) return;
    const { left, right } = bar.getBoundingClientRect();
    place(bar, 'left', Math.min(...over.map((box) => box.left)) - left);
    place(bar, 'right', right - Math.max(...over.map((box) => box.right)));
  };
  const look = (): void => {
    given = boxes();
    const last = path;
    path = new Set();
    const wanted = new Set(given.flatMap((box) => boxesIn(side, box, path)));
    const next = [...wanted].map((box) => {
      const own = watched.find((one) => one.box === box);
      const part = partAt(side, box);
      const height = part?.getBoundingClientRect().height ?? 0;
      // The limit of the observer is a share of the height, so a very different height needs a new one.
      return own && own.part === part && height <= own.height * 2 && height * 2 >= own.height
        ? own
        : watch(side, box, tell);
    });
    for (const old of watched) if (!next.includes(old)) old.stop();
    watched = next;
    for (const { look: again } of watched) again();
    tell();
    for (const old of last) if (!path.has(old)) sizes.unobserve(old);
    for (const element of path) if (!last.has(element)) sizes.observe(element);
  };
  const plan = (): void => {
    cancelAnimationFrame(planned);
    planned = requestAnimationFrame(look);
  };
  const sizes = new ResizeObserver(look);
  const changed = (): boolean => {
    const now = boxes();
    return now.length !== given.length || now.some((box, index) => box !== given[index]);
  };
  const forget = onPageChange((changes) => {
    // Nothing here measures, because a page can change very often.
    if (changed() || changes.some(({ target }) => target instanceof Element && path.has(target))) plan();
  });
  // Its first message is the first look, after the layout that the browser does for its picture.
  given = boxes();
  path = new Set(given);
  for (const box of given) sizes.observe(box);
  return {
    check: () => {
      if (changed()) look();
    },
    stop: () => {
      forget();
      cancelAnimationFrame(planned);
      sizes.disconnect();
      for (const { stop } of watched) stop();
      bar.removeAttribute('data-edge');
      for (const end of ['left', 'right'] as const) place(bar, end, 0);
    },
  };
}
