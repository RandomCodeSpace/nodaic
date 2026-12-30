// Everything that a long history does without React: it reads pages, it follows the end, and it holds the text of the
// reader while pages come in and go out.
import { exact, followsAfter, goesUp, near, pause, toGo } from './follow-end.ts';
import { goInto, moves, type Going, type GoToOptions } from './go-to.ts';
import { pagePlace, rowOf } from './page-place.ts';
import {
  hasMore,
  isSame,
  limits,
  readFor,
  surplus,
  type Chunk,
  type Page,
  type PageItem,
  type PageWindow,
  type Side,
} from './page-window.ts';

type Where =
  /** The newest or the oldest items. */
  | { at: 'end' | 'start'; before?: never; after?: never; around?: never }
  /** The items before this one, without it. */
  | { before: string; at?: never; after?: never; around?: never }
  /** The items after this one, without it. */
  | { after: string; at?: never; before?: never; around?: never }
  /** This item in the middle, with items at both sides. */
  | { around: string; at?: never; before?: never; after?: never };

export type PageRequest = Where & {
  /** A wish: the answer can have fewer or more items. */
  limit: number;
  /** The answer is not necessary any more, for example because the reader went to a different place. */
  signal: AbortSignal;
};

type Answer<Item extends PageItem> = Page<Item> | null;
export type ReadPage<Item extends PageItem> = (request: PageRequest) => Answer<Item> | Promise<Answer<Item>>;

/** A message to go to: its id, an element in the page, or a function that looks for it in each page. */
export type PageTarget<Item extends PageItem> =
  | string
  | Element
  | Range
  | null
  /** It gives the id, `older` or `newer` to go on at this side, or `null`. */
  | ((items: readonly Item[]) => string | null);

export type PageAction<Item extends PageItem> =
  | { type: 'start'; page: Page<Item>; tail?: boolean }
  | { type: 'chunk'; page: Page<Item>; chunk: Chunk; from: 'before' | 'after' }
  | { type: 'page'; page: Page<Item>; side: Side; next: string }
  | { type: 'end'; page: Page<Item> }
  | { type: 'drop'; side: Side; count: number }
  | { type: 'whole' }
  | { type: 'live'; live: readonly Item[] };

export type EdgeState = 'reading' | 'failed' | undefined;

export interface PageStatus {
  /** The list waits for its first page. */
  first: EdgeState;
  older: EdgeState;
  newer: EdgeState;
  /** The list reads for a jump. `count` is the number of items until now. */
  jump: { count: number; failed?: boolean } | undefined;
}

/** What is in the page now. */
export interface Shown<Item extends PageItem> {
  window: PageWindow<Item>;
  items: readonly Item[];
  /** Only the last items are there, because the first picture must be quick. */
  tail: boolean;
}

export interface PageHost<Item extends PageItem> {
  read: ReadPage<Item>;
  sizeOf: ((item: Item) => number) | undefined;
  /** With `soft`, React can do more important work first. */
  change: (action: PageAction<Item>, soft: boolean) => void;
  status: (next: Partial<PageStatus>) => void;
  /** The reader sees the end of the items in the page, or not any more. */
  atEnd: (next: boolean) => void;
}

export interface PagePlaceParts {
  view: HTMLElement;
  list: HTMLElement;
  /** The empty rooms of the pages that went out. */
  above: HTMLElement;
  below: HTMLElement;
}

export interface PageEngine<Item extends PageItem> {
  /** Just before React changes the page, and just after it. */
  before: (next: Shown<Item>) => void;
  after: (next: Shown<Item>) => void;
  toEnd: () => void;
  goTo: (target: PageTarget<Item>, options: JumpOptions) => Promise<boolean>;
  reload: () => void;
  retry: (where: 'first' | 'jump' | Side) => void;
  /** Stops a jump that still reads. */
  stop: () => void;
  end: () => void;
}

export interface JumpOptions extends GoToOptions {
  focus?: boolean;
  signal?: AbortSignal;
}

/** A read that needs longer than this failed. */
const patience = 10_000;
/** The reader rests, or a phone does not scroll on its own any more. */
const rest = 150;
/** A function can ask for so many pages. */
const mostPages = 40;
/** With these, a person scrolls. */
const inputs = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const;

type Place = { end: true } | { end?: never; id: string; top: number };
const places = new Map<string, Place>();
const mostPlaces = 200;

function remember(name: string, place: Place): void {
  // The newest one is the last one.
  places.delete(name);
  places.set(name, place);
  const [oldest] = places.keys();
  if (places.size > mostPlaces && oldest !== undefined) places.delete(oldest);
}

const isText = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches('input, textarea, select, [role="slider"]'));

interface Load<Item extends PageItem> {
  /** The item beside which it reads. */
  next: string;
  own: AbortController;
  page?: Page<Item>;
  /** The reader comes near. Without it, the page waits. */
  wanted: boolean;
  /** React has the page now. */
  sent?: boolean;
  failed?: boolean;
}

/** Looks for an id at the older side first, and then at the newer one. */
function finder(id: string): (page: Page<PageItem>) => string | null {
  let to: Side = 'older';
  return ({ items: all, older, newer }) => {
    if (all.some((item) => item.id === id)) return id;
    if (to === 'older' && !older) to = 'newer';
    return to === 'older' || newer ? to : null;
  };
}

const count = (chunks: readonly Chunk[]): number => chunks.reduce((all, chunk) => all + chunk.count, 0);

export function pageEngine<Item extends PageItem>(
  { view, list, above, below }: PagePlaceParts,
  host: () => PageHost<Item>,
  memory: string | undefined,
  started: Shown<Item>,
): PageEngine<Item> {
  let { window, items, tail } = started;
  const place = pagePlace(view, list);
  /** The list stays at its end. A reader who is only near it reads something, so the text stays. */
  let following = true;
  /** The reader wants to go up, and the list waits for the first complete step. */
  let rising: ReturnType<typeof setTimeout> | undefined;
  /** The list must still go to its end, because the browser could not scroll yet. */
  let owes = false;
  let told = true;
  /** The last moment of a wheel, a finger, a key or a press in the list. */
  let input = -Infinity;
  /** Where the reader moves. A page never reads in the other direction. */
  let direction: Side | null = null;
  /** The heights of the two rooms. */
  let up = 0;
  let down = 0;
  /** A part of a pixel, because WebKit scrolls only by complete ones. */
  let part = 0;
  let lastTop = view.scrollTop;
  let written = -1;
  let height = view.clientHeight;
  let going: Going | null = null;
  /** The read of a jump, of the first page or of a room. */
  let journey: AbortController | null = null;
  /** What to do as soon as the page of a jump is there. */
  let arrival: (() => void) | null = null;
  const loads: { older?: Load<Item> | undefined; newer?: Load<Item> | undefined } = {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;
  let ended = false;

  // Chromium holds the text alone, but not at the very start of the list. The others do not, see `reading-place.ts`.
  const anchored =
    /Chrom(?:e|ium)\//.test(navigator.userAgent) &&
    getComputedStyle(view).getPropertyValue('overflow-anchor') !== 'none';
  if (!anchored) view.style.setProperty('overflow-anchor', 'none');

  // On a phone of Apple, a write of `scrollTop` stops a scroll that still runs, or the browser forgets it.
  const phone = CSS.supports('-webkit-touch-callout', 'none');
  let finger = false;
  let scrolledAt = -Infinity;
  const isQuiet = (): boolean => !phone || (!finger && performance.now() - scrolledAt >= rest);

  const hasEnd = (): boolean => !hasMore(window, 'newer');
  const isNearEnd = (): boolean => hasEnd() && toGo(view) < near;
  const reach = (): number => Math.min(Math.max(view.clientHeight * 3, 200), 1600);
  /** How much is above and below the window. It is below 0 if the reader is in an empty room. */
  const room = (): { older: number; newer: number } => {
    const [box, all] = [view.getBoundingClientRect(), list.getBoundingClientRect()];
    return { older: box.top - all.top, newer: all.bottom - box.bottom };
  };
  const isLost = (): boolean => {
    const { older, newer } = room();
    return items.length > 0 && Math.min(older, newer) < -view.clientHeight + 1;
  };

  const tell = (next: boolean): void => {
    if (told === next) return;
    told = next;
    host().atEnd(next);
  };
  const still = (): void => {
    clearTimeout(rising);
    rising = undefined;
  };
  /** Is this the first complete step of a reader who wants to go up? The browser can make it before its event. */
  const rose = (): boolean => {
    if (rising === undefined || view.scrollTop >= lastTop || toGo(view) < exact) return false;
    still();
    return true;
  };
  const follow = (next: boolean, atEnd = next): void => {
    still();
    following = next;
    tell(atEnd);
  };

  const later = (): void => {
    clearTimeout(timer);
    timer = setTimeout(settle, rest);
  };

  const drawRooms = (): void => {
    const heights: [HTMLElement, number][] = [
      [above, up + part],
      [below, down],
    ];
    for (const [element, value] of heights) {
      const next = value > 0 ? `${String(value)}px` : '';
      if (element.style.getPropertyValue('block-size') !== next)
        element.style.setProperty('block-size', next);
    }
  };

  const wrote = (): void => {
    written = view.scrollTop;
    lastTop = written;
  };
  const toBottom = (): void => {
    if (toGo(view) >= 1) {
      if (!isQuiet()) {
        owes = true;
        later();
        return;
      }
      view.scrollTop = view.scrollHeight;
      wrote();
    }
    // WebKit can refuse a scroll into new height until the next picture.
    owes = toGo(view) >= exact;
  };

  /**
   * The text moved after a change of the page. It goes back, and the reader sees nothing of it. Then the new place counts. If the
   * browser cannot scroll so far yet, the old place stays, and the next look goes on.
   */
  const shift = (scrolled: boolean): void => {
    const moved = place.away(scrolled);
    // The smooth scroll of WebKit stops between two pixels, and `scrollTop` does not say it. That is no move of the text.
    if (scrolled && Math.abs(moved) < 1) {
      place.mark();
      return;
    }
    let done = correct(moved, scrolled);
    // WebKit can cut the scroll position after the first look, so the correction is wrong by one pixel.
    for (let turn = 0; done && turn < 2; turn += 1) {
      const away = place.away(true);
      if (Math.abs(away) < 0.01) break;
      done = correct(away, true);
    }
    if (done) place.mark();
  };
  const correct = (away: number, scrolled: boolean): boolean => {
    let left = away;
    if (!anchored && window.above.length > 0) {
      // The empty room above takes it, so nothing scrolls.
      const taken = Math.min(up, left);
      up -= taken;
      left -= taken;
    }
    if (Math.abs(left) < 0.01) {
      drawRooms();
      place.corrected(view.scrollTop, scrolled);
      return true;
    }
    if (!isQuiet()) {
      drawRooms();
      later();
      return false;
    }
    // Only complete pixels for the scroll, and the room above has the rest.
    const steps = Math.ceil(left - part - 0.001);
    part = Math.max(0, steps - left + part);
    // The browser must not correct the correction.
    if (anchored) view.style.setProperty('overflow-anchor', 'none');
    drawRooms();
    // Relative, so that a scroll with the wheel or a finger goes on.
    const from = view.scrollTop;
    if (steps !== 0) view.scrollBy({ top: steps, behavior: 'instant' });
    wrote();
    if (anchored) view.style.removeProperty('overflow-anchor');
    const now = view.scrollTop;
    place.corrected(from, scrolled);
    // At its two ends, the list cannot go on. But WebKit can stop earlier, because it learns the new height of the content
    // only in the next picture.
    return (
      Math.abs(now - from - steps) < 1 ||
      (steps < 0 ? now <= 0 : view.scrollHeight - view.clientHeight - now < 1)
    );
  };

  /** Holds the text after something in the page has a new height. */
  const hold = (): void => {
    if (going) {
      going.hold();
      wrote();
      return;
    }
    if (following && hasEnd()) {
      toBottom();
      return;
    }
    if (!anchored || view.scrollTop < 1) shift(true);
    // An answer grows below the reader, and nothing scrolls.
    if (rising === undefined) tell(isNearEnd());
  };

  /** Reads one time. `done` runs at once if the application has the page. */
  const ask = (
    where: Where,
    limit: number,
    own: AbortController,
    done: (page: Answer<Item>) => void,
    fail: () => void,
  ): void => {
    // A read that needs too long ends alone, and the jump around it can go on.
    const request = new AbortController();
    const { signal } = request;
    const end = (run: () => void): void => {
      clearTimeout(wait);
      if (!signal.aborted) run();
    };
    const wait = setTimeout(
      () =>
        end(() => {
          request.abort();
          fail();
        }),
      patience,
    );
    own.signal.addEventListener('abort', () => {
      clearTimeout(wait);
      request.abort();
    });
    const comes = async (answer: Promise<Answer<Item>>): Promise<void> => {
      let page: Answer<Item>;
      try {
        page = await answer;
      } catch {
        end(fail);
        return;
      }
      end(() => done(page));
    };
    let answer: ReturnType<ReadPage<Item>>;
    try {
      answer = host().read({ ...where, limit, signal });
    } catch {
      end(fail);
      return;
    }
    if (answer instanceof Promise) void comes(answer);
    else {
      const page = answer;
      end(() => done(page));
    }
  };
  const askLater = (where: Where, limit: number, own: AbortController): Promise<Answer<Item>> =>
    new Promise((resolve, reject) => {
      own.signal.addEventListener('abort', () => reject(new Error('stopped')));
      ask(where, limit, own, resolve, () => reject(new Error('failed')));
    });

  // ——— Pages at the two sides

  const drop = (side: Side): void => {
    const load = loads[side];
    if (!load) return;
    loads[side] = undefined;
    load.own.abort();
    if (load.wanted) host().status({ [side]: undefined });
  };

  /** The page is there and the reader comes near. A phone waits until the finger is up. */
  const take = (side: Side): void => {
    const load = loads[side];
    if (!load?.page || !load.wanted || load.sent) return;
    if (!isQuiet()) {
      later();
      return;
    }
    load.sent = true;
    host().change({ type: 'page', page: load.page, side, next: load.next }, true);
  };

  const load = (side: Side, wanted: boolean): void => {
    const edge = side === 'older' ? window.items[0] : window.items.at(-1);
    if (!edge || !hasMore(window, side)) return;
    let now = loads[side];
    if (now && now.next !== edge.id) {
      drop(side);
      now = undefined;
    }
    if (now) {
      // A person must press the button after a fault, or the server gets the same question again and again.
      if (!wanted || now.wanted) return;
      if (!now.failed) {
        now.wanted = true;
        if (!now.page) host().status({ [side]: 'reading' });
        take(side);
        return;
      }
    }
    const next: Load<Item> = { next: edge.id, own: new AbortController(), wanted };
    loads[side] = next;
    if (wanted) host().status({ [side]: 'reading' });
    ask(
      side === 'older' ? { before: edge.id } : { after: edge.id },
      limits.page,
      next.own,
      (page) => {
        next.page = page ?? { items: [], older: false, newer: false };
        take(side);
      },
      () => {
        next.failed = true;
        if (next.wanted) host().status({ [side]: 'failed' });
      },
    );
  };

  /** Reads a page if the reader comes near to an edge. */
  const consider = (): void => {
    if (tail || journey || window.items.length === 0) return;
    const { older, newer } = room();
    const box = view.clientHeight;
    if (going) {
      // The target can only stand at the start of the window if there is enough below it.
      if (newer < box) load('newer', true);
      return;
    }
    if (list.scrollHeight <= box + 1 && window.above.length === 0 && window.below.length === 0) {
      // Nothing scrolls yet, so the reader cannot ask for more.
      load(hasMore(window, 'older') ? 'older' : 'newer', true);
      return;
    }
    if (isLost()) return;
    if (direction === 'older' && older < reach() && (older <= newer || hasEnd())) load('older', true);
    if (direction === 'newer' && newer < reach() && (newer <= older || !hasMore(window, 'older')))
      load('newer', true);
    // The next older page is ready before the reader needs it.
    if (direction !== 'newer' && window.above.length === 0) load('older', false);
  };

  /** Takes the farthest page away if too much is in the page. */
  const trim = (): void => {
    if (ended || tail || journey || going) return;
    const selection = document.getSelection();
    if (selection?.isCollapsed === false && list.contains(selection.anchorNode)) return;
    const far = room();
    const side = far.older > far.newer ? 'older' : 'newer';
    const gone = surplus(items, side, host().sizeOf);
    if (gone === 0) return;
    const edge = side === 'older' ? items[gone] : items[items.length - 1 - gone];
    const row = edge && rowOf(list, edge.id);
    if (!row) return;
    const [box, stays] = [view.getBoundingClientRect(), row.getBoundingClientRect()];
    // Folded items take little room. A page that would come back at once stays.
    if ((side === 'older' ? box.top - stays.top : stays.bottom - box.bottom) < reach() + view.clientHeight)
      return;
    drop(side);
    host().change({ type: 'drop', side, count: gone }, false);
  };

  // ——— Jumps

  const watch = (event: Event): void => {
    const { target, type } = event;
    if (!(target instanceof Element) || target.closest('[data-nd-dock], [data-nd-jump]')) return;
    if (type === 'wheel' || view.contains(target)) stop();
  };
  const outer = view.parentElement ?? view;
  const travel = (read: number | null): AbortController => {
    leave();
    const own = new AbortController();
    journey = own;
    for (const name of moves) outer.addEventListener(name, watch, { capture: true, passive: true });
    if (read !== null) host().status({ jump: { count: read } });
    return own;
  };
  /** Ends each read and each jump. */
  function leave(): void {
    going?.stop();
    going = null;
    arrival = null;
    drop('older');
    drop('newer');
    for (const name of moves) outer.removeEventListener(name, watch, { capture: true });
    journey?.abort();
    journey = null;
    host().status({ jump: undefined });
  }
  function stop(): void {
    if (!journey) return;
    leave();
    if (following && !hasEnd()) follow(false);
  }
  /** The page of a jump is there. `run` comes after React showed it. */
  const arrive = (action: PageAction<Item>, run: () => void): void => {
    arrival = () => {
      leave();
      run();
    };
    host().change(action, false);
  };

  /** Reads page after page, until `find` gives an answer. */
  const walk = async (
    from: Page<Item>,
    own: AbortController,
    find: (page: Page<Item>) => string | null,
    most: number,
  ): Promise<{ page: Page<Item>; id: string } | null> => {
    let page = from;
    let read = 0;
    let side: Side | undefined;
    for (let turn = 0; turn <= most; turn += 1) {
      const to = find(page);
      if (to === null) return null;
      if (to !== 'older' && to !== 'newer') return { page, id: to };
      // Nothing was at the first side, so it goes on at the other side of the first page.
      if (side !== undefined && to !== side) page = from;
      side = to;
      const edge = to === 'older' ? page.items[0] : page.items.at(-1);
      if (!edge || !page[to] || turn === most) return null;
      // Each page asks for the one before it.
      const next = await askLater(
        to === 'older' ? { before: edge.id } : { after: edge.id },
        limits.page,
        own,
      );
      // A server that repeats a page would be asked without an end.
      if (!next || (to === 'older' ? next.items[0] : next.items.at(-1))?.id === edge.id) return null;
      if (next.items.length === 0) return null;
      page = next;
      read += next.items.length;
      host().status({ jump: { count: read } });
    }
    return null;
  };
  /** Nothing is after the newest page, also if the server says so. */
  const newest = (page: Answer<Item>): Page<Item> => ({
    ...(page ?? { items: [], older: false }),
    newer: false,
  });
  /** The items in the page, as if they were one page of the server. */
  const present = (): Page<Item> => ({
    items: window.items,
    older: hasMore(window, 'older'),
    newer: hasMore(window, 'newer'),
  });
  /** The element of an item. A closed group can open for it. */
  const waitForRow = async (id: string): Promise<Element | null> => {
    const start = performance.now();
    let row = rowOf(list, id);
    while (row?.id !== id && performance.now() - start < rest) {
      await new Promise((next) => {
        requestAnimationFrame(next);
      });
      row = rowOf(list, id);
    }
    return row;
  };

  const land = (target: Element | Range, { focus, signal: _signal, ...options }: JumpOptions): boolean => {
    const { startContainer: node } = target instanceof Range ? target : { startContainer: target };
    const element = node instanceof Element ? node : node.parentElement;
    if (!element || !list.contains(element)) return false;
    going?.stop();
    follow(false);
    direction = null;
    const now = goInto(view, target, {
      ...options,
      element,
      message: element.closest('.nd-conversation-list > *') ?? element,
      onStop: () => {
        if (going !== now) return;
        going = null;
        if (ended) return;
        wrote();
        follow(hasEnd() && toGo(view) < exact, isNearEnd());
        place.mark();
        trim();
      },
    });
    going = now;
    if (focus && element instanceof HTMLElement) {
      if (element.tabIndex < 0 && !element.hasAttribute('tabindex')) {
        element.tabIndex = -1;
        element.addEventListener('blur', () => element.removeAttribute('tabindex'), { once: true });
      }
      element.focus({ preventScroll: true });
    }
    consider();
    return true;
  };

  const goTo = async (target: PageTarget<Item>, options: JumpOptions): Promise<boolean> => {
    if (target === null || ended || options.signal?.aborted) return false;
    if (typeof target === 'object') {
      leave();
      return land(target, options);
    }
    const look = typeof target === 'string' ? finder(target) : ({ items: all }: Page<Item>) => target(all);
    const own = travel(0);
    options.signal?.addEventListener('abort', () => {
      if (journey === own) stop();
    });
    try {
      let found: { page: Page<Item>; id: string } | null;
      const first = typeof target === 'string' ? target : null;
      if (first !== null && rowOf(list, first)) found = { page: present(), id: first };
      else {
        const page = first === null ? null : await askLater({ around: first }, limits.page, own);
        found =
          page && first !== null && page.items.some(({ id }) => id === first)
            ? { page, id: first }
            : await walk(present(), own, look, first === null ? mostPages : Infinity);
      }
      if (!found || own.signal.aborted) {
        if (journey === own) leave();
        return false;
      }
      const { id, page } = found;
      if (!rowOf(list, id)) {
        // It is there after the next picture of React.
        await new Promise<void>((resolve, reject) => {
          own.signal.addEventListener('abort', () => reject(new Error('stopped')));
          arrival = resolve;
          host().change({ type: 'start', page }, false);
        });
      }
      const row = await waitForRow(id);
      if (own.signal.aborted) return false;
      leave();
      return row !== null && land(row, options);
    } catch {
      if (journey === own) leave();
      return false;
    }
  };

  const toEnd = (): void => {
    follow(true);
    if (hasEnd() && items.length > 0) {
      leave();
      toBottom();
      return;
    }
    const own = travel(0);
    ask(
      { at: 'end' },
      limits.first,
      own,
      (page) => {
        if (page) arrive({ type: 'start', page: newest(page) }, () => follow(true));
        else stop();
      },
      () => failed('end'),
    );
  };

  /** Which jump the button "Try again" repeats. */
  let again: 'end' | 'start' = 'end';
  function failed(which: typeof again): void {
    leave();
    again = which;
    if (which === 'end') follow(false);
    host().status({ jump: { count: 0, failed: true } });
  }

  const toTop = (): void => {
    follow(false);
    direction = null;
    view.scrollTop = 0;
    wrote();
    place.mark();
    later();
  };
  const toStart = async (): Promise<void> => {
    if (!hasMore(window, 'older')) {
      leave();
      toTop();
      return;
    }
    const own = travel(0);
    try {
      let page = await askLater({ at: 'start' }, limits.page, own);
      if (!page) {
        let oldest: Page<Item> | null = null;
        await walk(
          present(),
          own,
          (next) => {
            oldest = next;
            return next.older ? 'older' : null;
          },
          Infinity,
        );
        page = oldest;
      }
      if (page && !own.signal.aborted) arrive({ type: 'start', page }, toTop);
    } catch {
      if (journey === own) failed('start');
    }
  };

  /** The reader pulled the scroll bar into an empty room, and stays there. */
  const readRoom = (): void => {
    const side = room().older < 0 ? 'older' : 'newer';
    const chunks = side === 'older' ? window.above : window.below;
    const middle = view.scrollTop + view.clientHeight / 2;
    const at =
      side === 'older' ? middle / Math.max(up, 1) : (middle - up - list.offsetHeight) / Math.max(down, 1);
    let left = Math.min(Math.max(at, 0), 1) * count(chunks);
    const chunk = chunks.find((each) => (left -= each.count) <= 0) ?? chunks.at(-1);
    const where = chunk && readFor(window, chunk);
    if (!chunk || !where || chunk === (side === 'older' ? chunks.at(-1) : chunks[0])) {
      // The room is beside the items in the page.
      load(side, true);
      return;
    }
    const own = travel(0);
    ask(
      where,
      limits.page,
      own,
      (page) => {
        if (page) arrive({ type: 'chunk', page, chunk, from: 'before' in where ? 'before' : 'after' }, later);
        else stop();
      },
      stop,
    );
  };

  const open = async (): Promise<void> => {
    const saved = memory === undefined ? undefined : places.get(memory);
    const own = new AbortController();
    journey = own;
    const none = (): void => {
      journey = null;
      host().status({ first: 'failed' });
    };
    const atEnd = (): void =>
      ask(
        { at: 'end' },
        limits.first,
        own,
        (page) =>
          arrive({ type: 'start', page: newest(page), tail: true }, () => {
            host().status({ first: undefined });
            follow(true);
          }),
        none,
      );
    host().status({ first: 'reading' });
    if (!saved || saved.end) {
      atEnd();
      return;
    }
    const { id, top } = saved;
    try {
      let page = await askLater({ around: id }, limits.page, own);
      if (!page) {
        const last = await askLater({ at: 'end' }, limits.page, own);
        page = last && ((await walk(newest(last), own, finder(id), Infinity))?.page ?? null);
        host().status({ jump: undefined });
      }
      if (!page?.items.some((item) => item.id === id)) {
        atEnd();
        return;
      }
      following = false;
      arrive({ type: 'start', page }, () => {
        const row = rowOf(list, id);
        host().status({ first: undefined });
        tell(false);
        if (!row) return;
        view.scrollTop += row.getBoundingClientRect().top - view.getBoundingClientRect().top - top;
        wrote();
        place.mark();
        tell(isNearEnd());
      });
    } catch {
      // The item is not there any more.
      if (!own.signal.aborted) atEnd();
    }
  };

  /** Items went away, or the connection was lost. The place stays if one of the rows in view is still there. */
  const reload = async (): Promise<void> => {
    if (following || items.length === 0) {
      const own = travel(null);
      ask(
        { at: 'end' },
        limits.first,
        own,
        (page) => {
          if (page) arrive({ type: 'start', page: newest(page) }, () => follow(true));
          else stop();
        },
        () => failed('end'),
      );
      return;
    }
    place.mark();
    const own = travel(null);
    const seen = place.ids();
    for (const id of seen) {
      try {
        // Only the first row that is still there counts.
        let page = await askLater({ around: id }, limits.page, own);
        if (!page) {
          const last = items.findIndex((item) => item.id === seen.at(-1));
          const next = items[last + 1];
          page = await askLater(next ? { before: next.id } : { at: 'end' }, limits.page, own);
        }
        if (page?.items.some((item) => item.id === id)) {
          arrive({ type: 'start', page }, () => undefined);
          return;
        }
      } catch {
        if (journey !== own || own.signal.aborted) return;
      }
    }
    toEnd();
  };

  // ——— React

  /** Only the content of a row changed. The observer of the sizes sees it if this moves something. */
  const isQuietChange = (next: Shown<Item>): boolean =>
    next.tail === tail &&
    next.window.start === window.start &&
    next.window.above === window.above &&
    next.window.below === window.below &&
    hasMore(next.window, 'older') === hasMore(window, 'older') &&
    hasMore(next.window, 'newer') === hasMore(window, 'newer') &&
    isSame(next.items, items);
  let hadFocus = false;
  let holds = false;
  /** What `before` saw: the height of the list, the start of the first row, and the height of what goes away. */
  let last: { list: number; top: number; room: number; side: Side | null } = {
    list: 0,
    top: 0,
    room: 0,
    side: null,
  };
  /** How far the row of this item is below the start of the list. */
  const depth = (first: PageItem | undefined): number => {
    const row = first && rowOf(list, first.id);
    return row ? row.getBoundingClientRect().top - list.getBoundingClientRect().top : 0;
  };
  const before = (next: Shown<Item>): void => {
    if (isQuietChange(next)) return;
    rose();
    const root = view.getRootNode();
    const active = root instanceof ShadowRoot ? root.activeElement : document.activeElement;
    hadFocus = active !== null && active !== view && list.contains(active);
    // At the end, only the end counts. But a page that comes in above must not move it by a part of a pixel.
    holds = !following || !hasEnd() || next.items.at(-1) === items.at(-1);
    if (holds) place.mark();
    last = { list: list.offsetHeight, top: depth(window.items[0]), room: 0, side: null };
    if (next.window.start !== window.start) return;
    // The height of what goes away, because its room must be there before the browser looks at the page again.
    if (next.window.above.length > window.above.length) {
      const [first, stays] = [items[0], next.items[0]];
      const [from, to] = [first && rowOf(list, first.id), stays && rowOf(list, stays.id)];
      if (from && to)
        last = {
          ...last,
          side: 'older',
          room: to.getBoundingClientRect().top - from.getBoundingClientRect().top,
        };
    } else if (next.window.below.length > window.below.length) {
      const stays = next.items.at(-1);
      const row = stays && rowOf(list, stays.id);
      if (row)
        last = {
          ...last,
          side: 'newer',
          room: list.getBoundingClientRect().bottom - row.getBoundingClientRect().bottom,
        };
    }
  };

  const after = (next: Shown<Item>): void => {
    if (isQuietChange(next)) {
      ({ window, items } = next);
      return;
    }
    const old = window;
    const wasTail = tail;
    ({ window, items, tail } = next);
    const inRoom = window.start !== old.start && (window.above.length > 0 || window.below.length > 0);
    if (inRoom) {
      // The page of a room: everything keeps its place, and the page stands where the room was.
      const whole = up + last.list + down;
      if (count(window.above) < count(old.above)) {
        up *= count(window.above) / Math.max(count(old.above), 1);
        drawRooms();
        down = Math.max(0, whole - up - list.offsetHeight);
      } else {
        down *= count(window.below) / Math.max(count(old.below), 1);
        up = Math.max(0, whole - down - list.offsetHeight);
      }
      drawRooms();
    } else {
      if (last.side === 'older') up += last.room;
      if (last.side === 'newer') down += last.room;
      if (window.below.length === 0) down = 0;
      else if (last.side === null && window.items.at(-1) !== old.items.at(-1))
        down = Math.max(0, down - Math.max(0, list.offsetHeight - last.list));
      // The page came into its room.
      if (window.above.length === 0) up = 0;
      else if (last.side === null && window.items[0] !== old.items[0])
        up = Math.max(0, up - Math.max(0, depth(old.items[0]) - last.top));
      drawRooms();
    }
    last.side = null;
    for (const side of ['older', 'newer'] as const) {
      const edge = side === 'older' ? window.items[0] : window.items.at(-1);
      if (loads[side] && loads[side].next !== edge?.id) drop(side);
    }

    if (tail) {
      // The last items do not fill the window: then all must be there in this picture.
      if (list.scrollHeight < view.clientHeight * 1.5) host().change({ type: 'whole' }, false);
      else
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => host().change({ type: 'whole' }, true));
        });
    }
    const run = arrival;
    arrival = null;
    run?.();
    if (going) hold();
    else if (following && hasEnd()) {
      if (holds && !run) shift(false);
      toBottom();
    } else if (inRoom) place.mark();
    else shift(false);
    lastTop = view.scrollTop;

    if (hadFocus && (document.activeElement === null || document.activeElement === document.body))
      view.focus({ preventScroll: true });
    hadFocus = false;
    if (following && !hasEnd() && !journey) joinNewest();
    if (!wasTail || !tail) consider();
    setTimeout(trim);
  };

  /** The connection was lost, and the newest items of the application do not touch the ones in the page. */
  const joinNewest = (): void => {
    const own = travel(null);
    ask(
      { at: 'end' },
      limits.page,
      own,
      (page) => {
        if (page) arrive({ type: 'end', page: newest(page) }, () => follow(true));
        else stop();
      },
      () => failed('end'),
    );
  };

  // ——— The browser

  const scrolled = (): void => {
    rose();
    const top = view.scrollTop;
    const moved = top - lastTop;
    const own = top === written;
    // While the list follows its end, it knows no place.
    const placed = !following;
    lastTop = top;
    // A scroll of the script is no scroll of the finger.
    if (!own) scrolledAt = performance.now();
    later();
    if (going || (journey && following)) return;
    if (moved !== 0 && !own) direction = moved < 0 ? 'older' : 'newer';
    if (rising !== undefined) return;
    following = hasEnd() && followsAfter(view, following, moved < 0 && !own, height, input);
    tell(following || isNearEnd());
    if (!following && !journey) {
      if (!anchored && placed && items.length > 0 && !own) shift(true);
      else place.mark();
    }
    consider();
  };

  function settle(): void {
    if (ended) return;
    if (!isQuiet()) {
      later();
      return;
    }
    // A reader who follows the end moves only for something new, and the observer of the sizes sees that.
    if (!following || !hasEnd() || owes || going) hold();
    take('older');
    take('newer');
    if (journey || going) return;
    if (isLost()) readRoom();
    else {
      consider();
      trim();
    }
  }

  const sizes = new ResizeObserver(() => {
    if (ended) return;
    rose();
    hold();
    height = view.clientHeight;
    lastTop = view.scrollTop;
    if (!following && !going && anchored) place.mark();
    consider();
  });
  sizes.observe(list);
  sizes.observe(view);

  /** At the start or at the end, nothing scrolls any more, but the reader still wants to go on. */
  const want = (side: Side): void => {
    direction = side;
    consider();
  };
  const key = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.altKey || isText(event.target)) return;
    const { key: name, shiftKey, metaKey, ctrlKey } = event;
    if (ctrlKey && name !== 'Home' && name !== 'End') return;
    if (name === 'Home' || (metaKey && name === 'ArrowUp')) {
      if (!hasMore(window, 'older')) return;
      event.preventDefault();
      void toStart();
    } else if (name === 'End' || (metaKey && name === 'ArrowDown')) {
      if (hasEnd()) return;
      event.preventDefault();
      toEnd();
    } else if (metaKey) return;
    else if (name === 'PageUp' || name === 'ArrowUp' || (name === ' ' && shiftKey)) want('older');
    else if (name === 'PageDown' || name === 'ArrowDown' || name === ' ') want('newer');
  };
  const wheel = ({ deltaY, ctrlKey }: WheelEvent): void => {
    if (!ctrlKey && deltaY !== 0) want(deltaY < 0 ? 'older' : 'newer');
  };
  let touched = 0;
  const touch = (event: TouchEvent): void => {
    finger = event.touches.length > 0;
    const y = event.touches[0]?.clientY;
    if (y === undefined) {
      scrolledAt = performance.now();
      later();
      return;
    }
    // The finger goes down, and older messages come into view.
    if (event.type === 'touchmove' && Math.abs(y - touched) > 4) want(y > touched ? 'older' : 'newer');
    touched = y;
  };
  const person = (event: Event): void => {
    input = performance.now();
    if (!(event instanceof WheelEvent || event instanceof KeyboardEvent) || !goesUp(event)) return;
    if (rising === undefined) {
      if (!following || !hasEnd() || going || journey) return;
      following = false;
      place.mark();
    }
    clearTimeout(rising);
    rising = setTimeout(() => {
      if (rose()) return;
      rising = undefined;
      following = hasEnd();
      if (!journey) hold();
    }, pause);
  };
  const passive = { passive: true };
  const touches = ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const;
  // First, because the reader can move the box in the same event.
  for (const name of inputs) view.addEventListener(name, person, passive);
  view.addEventListener('scroll', scrolled, passive);
  view.addEventListener('wheel', wheel, passive);
  view.addEventListener('keydown', key);
  for (const name of touches) view.addEventListener(name, touch, passive);

  if (window.start === 0) void open();

  return {
    before,
    after,
    toEnd,
    goTo,
    reload: () => void reload(),
    stop,
    retry: (where) => {
      if (where === 'first') void open();
      else if (where === 'jump') {
        if (again === 'end') toEnd();
        else void toStart();
      } else {
        drop(where);
        load(where, true);
      }
    },
    end: () => {
      if (memory !== undefined && window.items.length > 0) {
        place.mark();
        const row = place.row();
        if (((following || rising !== undefined) && hasEnd()) || !row) remember(memory, { end: true });
        else remember(memory, row);
      }
      leave();
      ended = true;
      clearTimeout(timer);
      clearTimeout(rising);
      cancelAnimationFrame(frame);
      sizes.disconnect();
      for (const name of inputs) view.removeEventListener(name, person);
      view.removeEventListener('scroll', scrolled);
      view.removeEventListener('wheel', wheel);
      view.removeEventListener('keydown', key);
      for (const name of touches) view.removeEventListener(name, touch);
    },
  };
}
