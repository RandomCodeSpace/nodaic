// Draws only the items of a long list that are near the view. It is the one engine for each long list of Nodaic: rows,
// messages, code. It knows no React and no items, only their number and their heights.
//
// The box that scrolls has one body. The items near the view are in the body, and its margins are the room of all others. A
// height that nobody measured yet is a guess, and a wrong guess must not move what the reader looks at. So the engine
// never corrects the place of the scroll while the reader moves: the margin above takes the difference. When the list
// rests, margin and place become correct together, and nobody sees it. This is also why no browser may correct the place
// itself (`overflow-anchor: none`).
//
// Items in the page cost almost nothing when it scrolls, but each change of the page does. So the engine draws in a few
// large steps in the direction of the reader, and an item stays in the page until there are too many of them.
import { exact, followsAfter, goesUp, near, riseFrom, toGo } from './follow-end.ts';
import { Heights } from './heights.ts';
import { onPage, onPageAll } from './page-events.ts';

export interface NearRange {
  /** The first item in the page. */
  first: number;
  /** The one after the last item in the page. */
  end: number;
}

export interface NearHost {
  /** The number of items. */
  count: () => number;
  /** What stays the same for an item in each new list. */
  key: (index: number) => string;
  /** The height that an item can have, before it was in the page. */
  guess: (index: number, width: number) => number;
  /** An item that stays at an end of the list and never holds the place of the reader, for example the line of a load. */
  loose?: ((key: string) => boolean) | undefined;
  /** A list that stands at its start stays there when items come in above, if this says so. Else its first item stays. */
  staysAtStart?: (() => boolean) | undefined;
  /** More items come after the last one, but the host does not have them yet. So the end is no place to follow. */
  isOpenEnd?: (() => boolean) | undefined;
  /** The elements of the items in the page, in their order. An element can have the ones after it in itself. */
  elements: () => ArrayLike<Element>;
  /** The host itself keeps an item in the page that has the focus or selected text, also far away from the view. */
  keepsUsed?: (() => boolean) | undefined;
  /** Puts these items into the page. With `now`, before the next picture. Then call `drawn`. */
  draw: (range: NearRange, now: boolean) => void;
  /** All items are in the page while the browser prints it. */
  prints?: boolean | undefined;
  /** Something of the host covers so many pixels at the start of the view. The reader starts below it. */
  edge?: ((index: number) => number) | undefined;
  /**
   * The item with the reader has a different height now, for example because its text has other lines. The host says how many
   * pixels lower the same content is in the item now. Without it, the start of the item stays in its place.
   */
  shift?: ((reader: NearReader) => number) | undefined;
  /** What must stay in view when the view gets lower, for example the current row. */
  stays?: (() => Element | null) | undefined;
  /** The list gets other items now. `reader` says what the reader saw until now. */
  replaced?: ((reader: () => NearReader) => void) | undefined;
  /** The reader came to the end of the list, or left it. */
  atEnd?: ((atEnd: boolean) => void) | undefined;
  /** The list rests, and these items are in view. */
  rest?: ((range: NearRange) => void) | undefined;
  /** The list was hidden and shows again. If the reader went on in a different list in the meantime, this is their place. */
  elsewhere?: (() => NearPlace | undefined) | undefined;
}

/** The first item that a person can read, with its size at that time. */
export interface NearReader {
  key: string;
  /** From the start of the view to the start of the item. */
  distance: number;
  /** From the start of the item to the first content that the person sees. */
  inside: number;
  height: number;
  /** The width of the list. */
  width: number;
}

/** A place in a list that an application can keep, for example for the next visit. */
export type NearPlace =
  | { end: true }
  | {
      end?: never;
      /** The first item in view. */
      key: string;
      /** How far the start of this item is above the start of the view, in pixels. */
      above: number;
      /** The place goes no farther than the end of this item, also if `above` says more. */
      last?: string | undefined;
    };

export interface NearJump {
  /**
   * Where the item goes. A number is the distance from the start of the view, in pixels. Without a value, near the start of
   * the view, and nothing moves if all of it is in view. A function is asked when the item is in the page and somebody sees it.
   */
  to?: 'start' | 'middle' | number | (() => 'start' | 'middle' | number) | undefined;
  /** The item goes so many pixels higher than `to` says, but no farther than the end of `last`. */
  above?: number | undefined;
  last?: string | undefined;
  /** What of the item goes there. It is asked when the item is in the page. */
  part?: ((element: Element) => Element | Range | null) | undefined;
}

export interface NearView {
  /** React changed the page: these items are in it. Call it before the picture. With `changed`, the list has other items. */
  drawn: (range: NearRange, changed: boolean) => void;
  toEnd: () => void;
  /** The last item grew. It can be out of the page, for example after a long selection, and then nothing else says it. */
  grew: () => void;
  goTo: (index: number, jump?: NearJump) => void;
  place: () => NearPlace;
  /** The key of the first item in view. */
  seen: () => string | undefined;
  /** The items in view, or nothing while the list moves. */
  inView: () => NearRange | undefined;
  /** The reader left the list at its start, also if new items moved it away from there. */
  isAtStart: () => boolean;
  toStart: () => void;
  /** Somebody sees the list. If it was hidden until now, it goes to the place of the reader first. */
  isShown: () => boolean;
  /** Where the reader is now, also in the middle of a scroll. Call it when the list goes away. */
  leave: () => NearPlace | undefined;
  stop: () => void;
}

export interface NearOptions {
  /** Starts at the end, and follows it while the list grows. */
  follow?: boolean | undefined;
  /** Where the reader was. */
  start?: NearPlace | undefined;
  /** An engine before this one stopped at `start`, for example in a hidden page. The items of it are in the page still. */
  isBack?: boolean | undefined;
  /** When and how much it draws. */
  steps?: Partial<NearSteps> | undefined;
}

/** All numbers are heights of the view. */
export interface NearSteps {
  /** The page gets more items if less than this is left before or after the view. */
  least: number;
  /** So much gets into the page in the direction of the reader. */
  ahead: number;
  /** While the list rests, so much gets into the page before the reader comes there. */
  early: number;
  /** So much is before or after the view at the start. A reader who never scrolls pays only for this. */
  first: number;
  /** The items that are the farthest away leave the page if more than this is in it. */
  most: number;
}
export const usualSteps: NearSteps = { least: 0.75, ahead: 2.5, early: 0, first: 0.5, most: 30 };

/** The real heights for one width. The next visit of the same list starts with them. */
export interface NearMemory {
  width: number;
  /** The height of the view. A list that was never in the page can have the one of a list like it. */
  view: number;
  heights: Map<string, number>;
  /** The list that moved last, and where it is. Two lists with the same memory can be in the page, one of them hidden. */
  last?: { by: object; place: NearPlace; isAtStart: boolean } | undefined;
}

export const nearMemory = (like?: NearMemory): NearMemory => ({
  width: like?.width ?? 0,
  view: like?.view ?? 0,
  heights: new Map(),
});

/** The list rests if nothing scrolled for so long, in milliseconds. */
const rests = 150;
/** Below what must stay in view, in pixels. */
const besides = 8;
/** A change of a height belongs to a press for so long. */
const pressed = 400;
/** What a press opened can get its content from a server. */
const opened = 5000;
/** An item with the focus or with selected text stays in the page if it is not farther away, in items. */
const farthest = 100;
/** With these, a person scrolls. */
const inputs = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const;

/** A press on it can open something in its item. A press on a text opens nothing. A line with `data-act` opens by itself. */
const controls = 'a, button, input, select, textarea, label, summary, [role="button"], [data-act]';

const isField = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('input, textarea, select, [contenteditable]') !== null;

export function nearView(
  view: HTMLElement,
  body: HTMLElement,
  host: NearHost,
  memory: NearMemory,
  { follow = false, start, isBack = false, steps }: NearOptions = {},
): NearView {
  const { least, ahead, early, first: atStart, most } = { ...usualSteps, ...steps };
  const heights = new Heights();
  /** The items of the last picture. */
  let keys: string[] = [];
  /** The ones of them in the page. */
  let range: NearRange = { first: 0, end: 0 };
  /** The margins of the body, as it is in the page now. An engine before this one can have written them. */
  let above = Number.parseFloat(body.style.marginBlockStart) || 0;
  let below = Number.parseFloat(body.style.marginBlockEnd) || 0;
  let width = body.clientWidth;
  let viewHeight = view.clientHeight;
  const canFollow = (): boolean => follow && host.isOpenEnd?.() !== true;
  let hadOpenEnd = !canFollow();
  let following = canFollow() && (start === undefined || start.end === true);
  let told = true;
  /** The last move of the reader ended at the start of the list. */
  let isHome = !follow && start === undefined;
  /** The last moment of a wheel, a finger, a key or a press in the list. */
  let input = -Infinity;
  /** The last moment of a scroll, and its direction. */
  let moved = -Infinity;
  let goesBack = follow;
  let lastTop = view.scrollTop;
  /** What the box has after the last item, for example a field that stays at its end. */
  let after = 0;
  /** Where the script scrolled to. */
  let written = -1;
  /** The End key was the last input. The browser goes to the end that it knows, and the last items can move the real one away. */
  let wantsEnd = false;
  /** More items came while the browser went to that end. The reader still wants the end of this item, with the room below it. */
  let oldEnd: { key: string; below: number } | undefined;
  /** The item of the last press. Until then, it stays in its place. */
  let press: { key: string; until: number } | undefined;
  /**
   * The item of the last jump, or of the start. It stays in its place until the list rests, also if an item above it gets its
   * real height.
   */
  let aim: string | undefined;
  /** Where the list starts, until it is there. */
  let goal = start?.end ? undefined : start;
  /** Where the list must go as soon as these items are in the page. */
  let arrival: (() => void) | undefined;
  /** It came to rest while nobody saw it. */
  let restsLater = false;
  /** From the first scroll until the list rests. */
  let isMoving = false;
  /** Nobody scrolled yet, so the page has only what is in view and a little more. */
  let isNew = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;
  let ended = false;
  /** The mouse is down on the text of the list. This ends the wait for its end. */
  let release: (() => void) | undefined;
  /** The list went to its end with this selection in it, so the reader does not need the selection any more. */
  let isPassed = false;
  /** New content came below a selection. This ends the wait for the end of the selection. */
  let waiting: (() => void) | undefined;
  let resumes: ReturnType<typeof setTimeout> | undefined;

  view.style.setProperty('overflow-anchor', 'none');

  /** A small view needs more. */
  const views = (count: number): number => Math.max(viewHeight, 320) * count;
  const inPage = (index: number): boolean => index >= range.first && index < range.end;
  /** The heights before and after the items in the page. */
  const roomAbove = (): number => heights.before(range.first);
  const roomBelow = (): number => heights.total - heights.before(range.end);

  const pad = (nextAbove: number, nextBelow: number): void => {
    if (nextAbove !== above) {
      above = nextAbove;
      body.style.setProperty('margin-block-start', `${String(above)}px`);
    }
    if (nextBelow !== below) {
      below = nextBelow;
      body.style.setProperty('margin-block-end', `${String(below)}px`);
    }
  };

  const scrollTo = (top: number): void => {
    view.scrollTop = top;
    written = view.scrollTop;
    // A scroll of the reader can come before the event of this one.
    lastTop = written;
  };

  /** From the start of the view to the start of an item in the page. */
  const topOf = (index: number): number => above + heights.before(index) - roomAbove() - lastTop;

  /** The pixels above the start of the view, if the place is not after the end of the item `last`. */
  const upTo = (index: number, hidden: number, last: string | undefined): number => {
    const end = last === undefined ? -1 : keys.indexOf(last, index);
    return end < 0 ? hidden : Math.min(hidden, heights.before(end + 1) - heights.before(index));
  };

  /** The item at a distance from the start of the view. In the page, it is exact. */
  const itemAt = (distance: number): number => heights.at(roomAbove() + lastTop - above + distance);

  /** The first item in view, or at a distance in it, that can hold the place of the reader. */
  const firstInView = (distance = 0): number => {
    const index = Math.max(Math.min(itemAt(distance), range.end - 1), range.first);
    const next = keys.slice(index, range.end).findIndex((key) => !host.loose?.(key));
    return index + Math.max(next, 0);
  };

  /** The item of the last jump, while it holds the place. */
  const aimed = (): number | undefined => {
    const index = aim === undefined ? -1 : keys.indexOf(aim, range.first);
    return inPage(index) ? index : undefined;
  };
  const readerNow = (): NearReader => {
    const edge = host.edge?.(firstInView()) ?? 0;
    // A new width changes the item of a jump too, so its first line in view counts then.
    const index = (body.clientWidth === width ? aimed() : undefined) ?? firstInView(edge);
    const distance = topOf(index);
    return { key: keys[index] ?? '', distance, inside: edge - distance, height: heights.get(index), width };
  };
  /** Where the item of the reader must be now, so that its first line in view stays. Call it after `measure`. */
  const placeFor = (reader: NearReader, index: number): number =>
    host.shift && reader.inside > 0 && inPage(index) && heights.get(index) !== reader.height
      ? reader.distance - host.shift(reader)
      : reader.distance;

  /** Reads the real heights of all items in the page. `false`: nobody sees the list, so it has no heights. */
  const measure = (): boolean => {
    if (view.clientHeight === 0) return false;
    const elements = host.elements();
    const all = Math.min(elements.length, range.end - range.first);
    let top = elements[0]?.getBoundingClientRect().top ?? 0;
    for (let at = 0; at < all; at += 1) {
      const next = at + 1 < all ? elements[at + 1] : undefined;
      // From start to start, so that the space between two items is a part of the first one.
      const end = next
        ? next.getBoundingClientRect().top
        : (elements[at]?.getBoundingClientRect().bottom ?? top);
      heights.set(range.first + at, end - top);
      memory.heights.set(keys[range.first + at] ?? '', end - top);
      top = end;
    }
    return true;
  };

  /** A person selects text in the list, or did it. New content must not move it. */
  const isSelected = (): boolean => {
    if (release) return true;
    const selection = getSelection();
    return selection?.isCollapsed === false && body.contains(selection.anchorNode);
  };
  /** The reader went to the end, and the selection is not in view any more. So it holds nothing. */
  const passAbove = (): void => {
    const selection = getSelection();
    const first = firstInView();
    isPassed =
      !release &&
      [selection?.anchorNode, selection?.focusNode].every((node) => indexOf(node ?? null) < first);
  };
  /** New content brings the list to its end now. */
  const follows = (): boolean => {
    if (!following) return false;
    if (isSelected()) return isPassed;
    isPassed = false;
    return true;
  };

  const tell = (atEnd: boolean): void => {
    if (told === atEnd) return;
    told = atEnd;
    host.atEnd?.(atEnd);
  };

  /** From the start of the box to the end of the last item. */
  const endOfItems = (): number => above - roomAbove() + heights.total;

  const toBottom = (): void => {
    waiting?.();
    pad(roomAbove(), roomBelow());
    scrollTo(view.scrollHeight);
    if (lastTop > 0) after = lastTop + viewHeight - endOfItems();
    tell(!follow || canFollow());
  };

  /** The list became so short that its old place is not there any more. The browser moved the box, and no reader. */
  const isCut = (top: number): boolean =>
    view.clientHeight > 0 && top < lastTop && lastTop > view.scrollHeight - view.clientHeight + exact;

  /**
   * Puts an item in the page at a distance from the start of the view. While the reader moves, the margin above takes the
   * difference. A write of the place would stop the scroll of a finger, and in WebKit the one of a wheel too.
   */
  const hold = (index: number, distance: number): void => {
    const right = roomAbove();
    /** With this margin, the place of the scroll is correct as it is. */
    const free = lastTop + distance - (heights.before(index) - right);
    // While the page was busy, the box can move before its event. A box at its end moved only because the list is shorter.
    const top = view.scrollTop;
    const cut = isCut(top);
    const isUnseen = top !== lastTop && (top > lastTop || toGo(view) >= exact);
    if (Math.abs(free - right) < 0.5 && !cut) pad(right, roomBelow());
    else if ((isUnseen || (isMoving && !cut)) && range.first > 0 && free >= 0) pad(free, roomBelow());
    else {
      // WebKit scrolls only by complete pixels. The rest of a pixel stays in the margin.
      const step = Math.round(right - free);
      pad(range.first === 0 ? 0 : free + step, roomBelow());
      scrollTo((isUnseen ? top : lastTop) + step);
    }
  };

  /** The item in the page that has this node, or -1. */
  const indexOf = (node: Node | null): number => {
    if (!node || node === view || !body.contains(node)) return -1;
    const elements = host.elements();
    // An element with other ones in itself comes before them.
    for (let at = elements.length - 1; at >= 0; at -= 1)
      if (elements[at]?.contains(node)) return range.first + at;
    return -1;
  };

  /** The items from so many pixels above the view to so many below it, and the ones that a person uses. */
  const around = (up: number, down = up): NearRange => {
    if (keys.length === 0) return { first: 0, end: 0 };
    let first = itemAt(-up);
    let end = itemAt(viewHeight + down) + 1;
    if (host.keepsUsed?.() === true) return { first, end };
    const selection = getSelection();
    const nodes: (Node | null)[] = [document.activeElement];
    if (selection && !selection.isCollapsed) nodes.push(selection.anchorNode, selection.focusNode);
    for (const node of nodes) {
      const own = indexOf(node);
      if (own < 0) continue;
      if (own < first && first - own <= farthest) first = own;
      if (own >= end && own - end <= farthest) end = own + 1;
    }
    return { first, end };
  };

  const has = ({ first, end }: NearRange): boolean => first >= range.first && end <= range.end;

  /** The next items for the page: more in the direction of the reader, and the ones that are in it already. */
  const nextRange = (): NearRange => {
    if (isNew) return around(views(atStart));
    const next = goesBack ? around(views(ahead), views(least)) : around(views(least), views(ahead));
    // A jump. What is in the page is far away.
    if (next.first > range.end || next.end < range.first) return around(views(least));
    const all = { first: Math.min(next.first, range.first), end: Math.max(next.end, range.end) };
    if (heights.before(all.end) - heights.before(all.first) <= views(most)) return all;
    const kept = around(views(most / 3));
    return { first: Math.max(all.first, kept.first), end: Math.min(all.end, kept.end) };
  };

  /** The browser prints the page, and this is what the reader saw. */
  let onPaper: { index: number; distance: number; range: NearRange } | undefined;

  /** Draws more items if the reader comes near the edge of the ones in the page. */
  const look = (atOnce = true, room = isNew ? 0 : least): void => {
    if (onPaper) return;
    // A list that follows its end for hours gets longer, and nobody scrolls.
    const isFull =
      heights.before(range.end) - heights.before(range.first) > views(isNew && !isBack ? most / 3 : most);
    if (!isFull && has(around(views(room)))) return;
    const next = nextRange();
    // One item alone can be higher than all that the page may have.
    if (next.first === range.first && next.end === range.end) return;
    // Without its element, the focus would go to the start of the page.
    const focus = host.keepsUsed?.() === true ? -1 : indexOf(document.activeElement);
    if (focus >= 0 && (focus < next.first || focus >= next.end)) view.focus({ preventScroll: true });
    // An empty place is in view. In all other cases, React can take its time.
    const now = atOnce && !has(around(0));
    // The reader jumped to the end, for example with a key. The real heights must not move the end away.
    if (now && next.end === keys.length && lastTop > 0 && toGo(view) < exact) arrival = toBottom;
    host.draw(next, now);
  };

  const setFollowing = (next: boolean): void => {
    following = next && canFollow();
    tell(follows() || (canFollow() && toGo(view) < near));
  };

  /** The selection can be gone, and then the list goes to its end again. */
  const resume = (): void => {
    if (!following) waiting?.();
    if (!waiting || ended || onPaper || !follows() || rise.waits() || view.clientHeight === 0) return;
    toBottom();
    look();
  };
  /** The click of a press comes after the end of the press. It must find its text where that was. */
  const resumeSoon = (): void => {
    clearTimeout(resumes);
    resumes = setTimeout(resume);
  };

  /** New content came below a selection. All numbers are known, so the browser measures nothing for this. */
  const tellBelow = (): void => {
    if (!following) return;
    tell(endOfItems() + after - lastTop - viewHeight < near);
    if (waiting) return;
    const end = onPage('selectionchange', resumeSoon);
    waiting = () => {
      waiting = undefined;
      end();
    };
  };

  const rested = (): void => {
    isMoving = false;
    if (keys.length === 0) return;
    // A box without a size has no place, and a write would lose the real one. The list rests when somebody sees it again.
    if (view.clientHeight === 0) {
      hide();
      restsLater = true;
      return;
    }
    // Now the margin above gets its right height, together with the place of the scroll.
    const index = firstInView();
    aim = undefined;
    if (follows()) toBottom();
    else hold(index, topOf(index));
    const last = oldEnd ? keys.indexOf(oldEnd.key, range.first) : -1;
    if (oldEnd && inPage(last)) hold(last, viewHeight - oldEnd.below - heights.get(last));
    oldEnd = undefined;
    if (wantsEnd) {
      wantsEnd = false;
      // This is a scroll again, so the list rests a second time.
      if (toGo(view) >= exact) {
        toEnd();
        return;
      }
    }
    look(true, isNew ? 0 : Math.max(least, early));
    host.rest?.({ first: index, end: itemAt(viewHeight) + 1 });
  };

  const rise = riseFrom(
    view,
    () => lastTop,
    () => {
      following = canFollow();
      if (follows()) toBottom();
    },
  );

  /**
   * Waits for the end of a scroll. While the page is busy, the browser goes on with it and no event comes. A picture sends
   * the events first, so only a picture without a scroll says that the list rests.
   */
  const waitForRest = (): void => {
    const left = moved + rests - performance.now();
    if (left > 0) timer = setTimeout(waitForRest, left);
    else
      frame = requestAnimationFrame(() => {
        if (performance.now() - moved < rests || rise.waits()) waitForRest();
        else rested();
      });
  };

  const print = (): void => {
    if (keys.length === 0) return;
    const index = firstInView();
    onPaper = { index, distance: topOf(index), range: onPaper?.range ?? range };
    host.draw({ first: 0, end: keys.length }, true);
  };
  const printed = (): void => {
    if (!onPaper) return;
    const { index, distance, range: seen } = onPaper;
    onPaper = undefined;
    // On the paper, the list has no scroll, so the browser can lose the place.
    lastTop = view.scrollTop;
    if (follows()) toBottom();
    else hold(index, distance);
    // Back to the items from before. `look` alone keeps all that the page may have.
    if (seen.end <= keys.length) host.draw(seen, false);
    else look();
  };

  const scrolled = (): void => {
    if (onPaper) return;
    const top = view.scrollTop;
    if (!following && isCut(top)) {
      resized();
      lastTop = view.scrollTop;
      written = lastTop;
      return;
    }
    const up = top < lastTop && top !== written;
    const came = rise.came();
    const byReader = top !== lastTop && top !== written;
    if (byReader) {
      goesBack = top < lastTop;
      aim = undefined;
      isNew = false;
      isHome = top < exact;
    }
    lastTop = top;
    moved = performance.now();
    const wasMoving = isMoving;
    isMoving = true;
    if (follow && !rise.waits())
      setFollowing(
        // With a selection, new content can be below the view. So each move of the reader counts, and not only one up.
        !came &&
          (byReader && !follows()
            ? toGo(view) < exact
            : followsAfter(view, following, up, viewHeight, input)),
      );
    if (byReader && following && !follows()) passAbove();
    look();
    if (!wasMoving) waitForRest();
  };

  /** The heights of the last visit are only for the same width. */
  const keepWidth = (): void => {
    if (width === 0) return;
    if (memory.width !== width) memory.heights.clear();
    memory.width = width;
    memory.view = viewHeight;
  };

  const setHeights = (): void =>
    heights.reset(keys.length, (index) => memory.heights.get(keys[index] ?? '') ?? host.guess(index, width));

  const setSize = (): void => {
    viewHeight = view.clientHeight;
    memory.view = viewHeight;
    if (body.clientWidth === width) return;
    width = body.clientWidth;
    keepWidth();
    setHeights();
  };

  /** The list is hidden, for example with `hidden` on a box around it. This is the place of the reader until it shows again. */
  let unseen: (NearReader & { changed: boolean }) | undefined;
  const hide = (): void => {
    unseen ??= { ...readerNow(), changed: false };
  };

  /** So many pixels must the list go up, because the lower view covers what was in view completely. */
  const covered = (high: number): number => {
    if (viewHeight >= high) return 0;
    const box = host.stays?.()?.getBoundingClientRect();
    if (!box) return 0;
    const top = box.top - view.getBoundingClientRect().top;
    const end = top + box.height;
    return top < 0 || end > high || end <= viewHeight ? 0 : Math.min(end + besides - viewHeight, top);
  };

  /** The heights of the items in the page changed, or the size of the view. */
  const resized = (): void => {
    if (ended || onPaper) return;
    if (view.clientHeight === 0) {
      hide();
      return;
    }
    if (unseen) {
      const reader = unseen;
      const index = keys.indexOf(reader.key);
      unseen = undefined;
      setSize();
      measure();
      // A browser can forget the place of a hidden box.
      if (view.scrollTop !== lastTop) scrollTo(lastTop);
      const other = host.elsewhere?.();
      // A jump of the application in the meantime is newer. That a list stays at its start is no jump.
      if (other && (!arrival || arrival === toStart)) {
        arrival = undefined;
        goal = other.end ? undefined : other;
        following = canFollow() && other.end === true;
        started = false;
      }
      settle(index, reader.changed ? reader.distance : placeFor(reader, index), reader.changed);
      look(false);
      if (restsLater && !isMoving) {
        isMoving = true;
        moved = performance.now();
        waitForRest();
      }
      restsLater = false;
      return;
    }
    // A new width changes all items, and not only the one that a person opened.
    const opens = press && performance.now() < press.until && body.clientWidth === width;
    const own = opens ? keys.indexOf(press?.key ?? '', range.first) : -1;
    const reader = readerNow();
    const index = keys.indexOf(reader.key, range.first);
    const place = topOf(own);
    const before = heights.get(own);
    const high = viewHeight;
    setSize();
    measure();
    if (press && inPage(own) && heights.get(own) !== before) {
      // What the person opened stays below the pointer, also at the end of a list that follows.
      press.until = performance.now() + opened;
      hold(own, place);
      if (follow) setFollowing(following && toGo(view) < near);
    } else if (!following) {
      hold(index, placeFor(reader, index) - covered(high));
      if (follow) setFollowing(toGo(view) < exact);
    } else if (!follows()) {
      hold(index, placeFor(reader, index));
      tellBelow();
    } else if (!rise.waits()) toBottom();
    // A new height in the callback of its own observer is a fault for the browser.
    look(false);
  };

  /** The bar of the scroll belongs to the view. */
  const isInBody = (target: EventTarget | null): target is Element =>
    target instanceof Element && target !== view && body.contains(target);
  const isControl = (target: EventTarget | null): boolean =>
    isInBody(target) && target.closest(controls) !== null;

  const act = (event: Event): void => {
    input = performance.now();
    aim = undefined;
    oldEnd = undefined;
    wantsEnd = event instanceof KeyboardEvent && event.key === 'End' && !isField(event.target);
    if (event.type === 'click') {
      // In a list that follows its end, an item can grow by itself just after a press on its text.
      const opens = !follow || isControl(event.target);
      const index = opens && event.target instanceof Node ? indexOf(event.target) : -1;
      press = index < 0 ? undefined : { key: keys[index] ?? '', until: input + pressed };
    } else if (event instanceof PointerEvent) {
      isPassed = false;
      release?.();
      if (!follow || event.pointerType !== 'mouse' || event.button !== 0 || !isInBody(event.target)) return;
      // A press on a button selects nothing. But it can end a selection, and the button must not move below the pointer.
      if (isControl(event.target) && !isSelected()) return;
      const end = onPageAll(
        ['pointerup', 'pointercancel', 'blur'],
        ({ type, target }) => {
          // A press also takes the focus from a field.
          if (type !== 'blur' || target === window) release?.();
        },
        'first',
      );
      release = () => {
        release = undefined;
        end();
        if (waiting) resumeSoon();
      };
    } else if (following && (event instanceof WheelEvent || event instanceof KeyboardEvent) && goesUp(event))
      rise.start();
  };

  const load = (): void => {
    keys = Array.from({ length: host.count() }, (_, index) => host.key(index));
    setHeights();
  };

  /**
   * A box that shows again tells it only after the next layout. A jump can come before that, and then the kept place must not
   * come after it.
   */
  const isShown = (): boolean => {
    if (view.clientHeight === 0) return false;
    if (unseen) resized();
    return true;
  };

  const jump = (index: number, arrive: () => void): void => {
    following = false;
    wantsEnd = false;
    oldEnd = undefined;
    aim = undefined;
    rise.stop();
    const place = heights.before(index);
    const next = {
      first: heights.at(place - views(least)),
      end: heights.at(place + viewHeight + views(least)) + 1,
    };
    if (has(next)) arrive();
    else {
      arrival = arrive;
      host.draw(next, true);
    }
  };

  const goTo = (index: number, { to, above: hidden = 0, last, part }: NearJump = {}): void => {
    if (index < 0 || index >= keys.length) return;
    if (!isShown()) {
      const key = keys[index] ?? '';
      hide();
      arrival = () => goTo(keys.indexOf(key), { to, above: hidden, last, part });
      return;
    }
    jump(index, () => {
      const element = host.elements()[index - range.first];
      const own = (element && part?.(element)) ?? element;
      if (!element || !own) return;
      const box = own.getBoundingClientRect();
      const { top } = view.getBoundingClientRect();
      if (to === undefined && box.top >= top && box.bottom <= top + viewHeight) return;
      const asked = typeof to === 'function' ? to() : to;
      const room =
        typeof asked === 'number'
          ? asked
          : asked === 'middle'
            ? Math.max((viewHeight - box.height) / 2, 0)
            : Math.min(viewHeight / 8, 64);
      // The start of the view can have a space before the first item.
      const inList = box.top - top + view.scrollTop - above + roomAbove();
      pad(roomAbove(), roomBelow());
      scrollTo(inList - room + upTo(index, hidden, last));
      aim = keys[index];
      isHome = lastTop < exact;
      if (follow) setFollowing(toGo(view) < exact);
      look();
    });
  };

  const toStart = (): void => {
    isHome = true;
    aim = undefined;
    if (!isShown()) {
      hide();
      arrival = toStart;
    } else if (range.first === 0) {
      pad(0, roomBelow());
      if (lastTop !== 0) scrollTo(0);
    } else if (keys.length > 0) {
      arrival = toStart;
      host.draw({ first: 0, end: heights.at(viewHeight + views(least)) + 1 }, true);
    }
  };

  const toEnd = (): void => {
    if (heights.total === 0) return;
    aim = undefined;
    if (!isShown()) {
      hide();
      arrival = toEnd;
      return;
    }
    const next = { first: heights.at(heights.total - viewHeight - views(least)), end: keys.length };
    rise.stop();
    following = canFollow();
    isPassed = isSelected();
    if (has(next)) toBottom();
    else {
      arrival = toBottom;
      host.draw(next, true);
    }
  };

  keepWidth();
  /** The height of the items in the page at the last message of the observer. */
  let reported: number | undefined;
  const heightInPage = (): number => heights.before(range.end) - heights.before(range.first);
  const size = new ResizeObserver(() => {
    resized();
    // A hidden list has no height.
    reported = unseen ? undefined : heightInPage();
  });
  /**
   * TRAP: an observer compares only with its last message. Other items can have the same height in the end, but a different
   * one while they are drawn, for example before a long code is cut. Then no message comes, and the list keeps the wrong heights.
   */
  const watchAgain = (): void => {
    if (reported === heightInPage()) return;
    size.unobserve(body);
    size.observe(body);
  };
  // The content box of the body has no margins, so only the items change it.
  for (const element of [view, body]) size.observe(element);
  const passive = { passive: true };
  view.addEventListener('scroll', scrolled, passive);
  body.addEventListener('click', act, { capture: true, passive: true });
  for (const name of inputs) view.addEventListener(name, act, passive);
  if (host.prints) {
    window.addEventListener('beforeprint', print);
    window.addEventListener('afterprint', printed);
  }

  let started = false;

  /** All heights are known, so the list goes to its place. */
  const settle = (index: number, distance: number, changed: boolean): void => {
    const go = arrival;
    const isFirst = !started;
    arrival = undefined;
    started = true;
    if (go) {
      goal = undefined;
      go();
    } else if (isFirst) {
      if (following || (follow && !goal)) toBottom();
      else if (goal) {
        const own = keys.indexOf(goal.key);
        const { above: hidden, last } = goal;
        jump(own, () => {
          goal = undefined;
          if (!inPage(own)) return;
          hold(own, -upTo(own, hidden, last));
          aim = keys[own];
          isHome = !follow && lastTop < exact;
        });
      } else pad(roomAbove(), roomBelow());
    } else if (follows() && !rise.waits()) toBottom();
    else if (changed && isHome && host.staysAtStart?.() === true) toStart();
    else if (inPage(index)) hold(index, distance);
    // Many new items stand between the ones in the page and what the reader saw.
    else if (changed && index >= 0) jump(index, () => hold(index, distance));
    // After a far jump, the items of the last picture say nothing.
    else pad(roomAbove(), roomBelow());
    if (!follows()) tellBelow();
  };

  const place = (): NearPlace => {
    const isAtEnd = following || (view.clientHeight > 0 && toGo(view) < exact);
    if (keys.length === 0 || (canFollow() && isAtEnd)) return { end: true };
    // An engine that nobody saw yet has only the place where it must start.
    if (goal) return goal;
    if (unseen) return { key: unseen.key, above: -unseen.distance };
    const index = firstInView();
    return { key: keys[index] ?? '', above: -topOf(index) };
  };

  return {
    drawn: (next, changed) => {
      // The place comes from the last picture: the page has the new items already, but these numbers do not.
      let index = aimed() ?? firstInView();
      let distance = started ? topOf(index) : 0;
      if (changed || keys.length === 0) {
        if (started && keys.length > 0) host.replaced?.(readerNow);
        if (!canFollow()) following = false;
        if (follow && hadOpenEnd && wantsEnd) {
          const last = keys.findLastIndex((key) => !host.loose?.(key));
          wantsEnd = false;
          oldEnd = { key: keys[last] ?? '', below: after + heights.total - heights.before(last + 1) };
        }
        const old = keys;
        const [from, end] = [index, range.end];
        const tops = Array.from({ length: Math.max(end - from, 0) }, (_, at) => topOf(from + at));
        load();
        const now = new Map(keys.map((key, at) => [key, at]));
        // The first item in view can be gone. Then the next one holds the place.
        const left = tops.findIndex((_, at) => now.has(old[from + at] ?? ''));
        index = now.get(old[from + left] ?? '') ?? -1;
        distance = tops[left] ?? 0;
      }
      // Items that left the page give their room back before the browser measures. If not, it moves a list that is too short.
      const gone = started && !changed ? heights.before(next.first) - roomAbove() : 0;
      range = next;
      if (gone > 0) pad(above + gone, roomBelow());
      if (!measure()) {
        const key = keys[index] ?? '';
        const own = { key, distance, inside: 0, height: heights.get(index), width };
        const last = unseen && keys.includes(unseen.key) ? unseen : own;
        unseen = { ...last, changed: changed || unseen?.changed === true };
        return;
      }
      watchAgain();
      settle(index, distance, changed);
      // The last items came, or there are none, and the reader is at the end already.
      if (follow && changed && hadOpenEnd === canFollow()) {
        hadOpenEnd = !hadOpenEnd;
        setFollowing(toGo(view) < exact);
      }
      // A jump waits for its items. The box is not there yet, so what is in view now says nothing, and would take their place.
      if (!arrival) look();
    },
    toEnd,
    grew: () => {
      if (!started || range.end >= keys.length || arrival || !follows() || rise.waits()) return;
      if (view.clientHeight === 0) return;
      toBottom();
      look();
    },
    goTo,
    place,
    leave: () => {
      if (keys.length === 0) return undefined;
      // The event of the last step of the reader can be on its way.
      const top = view.isConnected && view.clientHeight > 0 ? view.scrollTop : lastTop;
      if (top !== lastTop && !unseen) {
        lastTop = top;
        isHome = top < exact;
        if (follow && toGo(view) >= exact) following = false;
        aim = undefined;
      }
      // The next engine goes on with the place that the application asked for, for example in `StrictMode`.
      const own = unseen || following ? undefined : aimed();
      return own === undefined ? place() : { key: keys[own] ?? '', above: -topOf(own) };
    },
    seen: () => keys[firstInView()],
    inView: () =>
      isMoving || keys.length === 0 ? undefined : { first: firstInView(), end: itemAt(viewHeight) + 1 },
    isAtStart: () => isHome,
    toStart,
    isShown,
    stop: () => {
      ended = true;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      rise.stop();
      release?.();
      waiting?.();
      clearTimeout(resumes);
      size.disconnect();
      view.removeEventListener('scroll', scrolled);
      body.removeEventListener('click', act, { capture: true });
      for (const name of inputs) view.removeEventListener(name, act);
      window.removeEventListener('beforeprint', print);
      window.removeEventListener('afterprint', printed);
    },
  };
}

/** The items of a new list that must be in the page: as many above and below what the reader sees as before. */
export function sameRange(
  { first, end }: NearRange,
  keysBefore: readonly string[],
  keysNow: readonly string[],
  seen: string | undefined,
): NearRange {
  const before = keysBefore.length;
  const now = keysNow.length;
  const places = new Map(keysNow.map((key, index) => [key, index]));
  const old = Math.max(seen === undefined ? first : keysBefore.indexOf(seen, first), first);
  // The item itself can be gone. Then the next one of the old list is in its place, or the one before it.
  const after = keysBefore.slice(old, end).findIndex((key) => places.has(key));
  const other = after < 0 ? keysBefore.slice(first, old).findLastIndex((key) => places.has(key)) : -1;
  const from = after >= 0 ? old + after : first + other;
  const place = after < 0 && other < 0 ? undefined : places.get(keysBefore[from] ?? '');
  // Nothing of it is left.
  if (place === undefined) return { first: Math.max(now - (end - first), 0), end: now };
  // New items at the end of a list that shows its end are in view.
  const more = end >= before ? fresh : 0;
  return { first: Math.max(place - (from - first), 0), end: Math.min(place + (end - from) + more, now) };
}

/** The items of a new list that stays at its start. */
export const rangeAtStart = ({ end }: NearRange, before: number, now: number): NearRange => ({
  first: 0,
  end: Math.min(end >= before ? end + fresh : end, now),
});

/** So many new items go into the page at once. A list that follows its end draws the rest after that. */
const fresh = 40;
