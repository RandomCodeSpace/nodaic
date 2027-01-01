// Keeps what the reader reads in its place while something above it changes. Chromium does it alone, but not at the very
// start of the list, where older messages come in. The others do not: Safari 16 has no scroll anchoring, a newer WebKit
// says that it has it and does nothing, and Firefox does nothing when a skipped message gets its real height.

import { exact, toGo } from '@nodaic/ui/internal';

interface Point {
  element: Element;
  /** How far it is below the edge of the box. */
  top: number;
}

export interface ReadingPlace {
  /** Remembers the first thing that the reader sees. */
  mark: () => void;
  /** The content has a new height: scrolls by the same distance as the content moved. */
  hold: () => void;
  /** React changed the messages, and the browser did not draw them yet. */
  changed: () => void;
  /**
   * The reader scrolled. A message can get its real height in the same step. With `draw`, it draws the messages above, and
   * this can stop the smooth scroll of WebKit.
   */
  scrolled: (draw: boolean) => void;
  /** The list follows its end now, so the old place has no meaning. */
  forget: () => void;
  /** The list goes away. */
  end: () => void;
}

/** The list rests if nothing scrolled for so long, in milliseconds. */
const rests = 150;
/** The first time, it is directly after the first picture, before a person can scroll. */
const firstRest = 30;

/** The first of these that ends below the edge. Each one is below the one before it. */
function firstBelow(all: ArrayLike<Element>, edge: number, from: number, to: number): number {
  let [low, high] = [from, to];
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if ((all[middle]?.getBoundingClientRect().bottom ?? Infinity) > edge + 1) high = middle;
    else low = middle + 1;
  }
  return low;
}

/** False while the browser skips the content of a message. Then the places in it are wrong. */
function isDrawn(part: Element | null): boolean {
  // Safari 16 does not know the function, and it skips nothing.
  return typeof part?.checkVisibility !== 'function' || part.checkVisibility({ contentVisibilityAuto: true });
}

function slot(element: Element | null): number {
  return element?.classList.contains('nd-conversation-slot') ? 1 : 0;
}

/** `follow` brings the list to its end or to its target, if it is there. */
export function readingPlace(view: HTMLElement, list: HTMLElement, follow: () => void): ReadingPlace {
  let points: Point[] = [];
  /** The scroll position of the points, and the height of the content. */
  let position = 0;
  let full = 0;
  // A question about the property is not enough, because WebKit gives a wrong answer.
  const anchored =
    /Chrom(?:e|ium)\//.test(navigator.userAgent) &&
    getComputedStyle(view).getPropertyValue('overflow-anchor') !== 'none';
  // Two corrections would move the text two times.
  if (!anchored) view.style.setProperty('overflow-anchor', 'none');

  /** The first message that ends below this line, and the end of the messages. */
  const messagesFrom = (line: number): { first: number; last: number } => {
    const all = list.children;
    // The start and the end of the list are no messages. A button for older messages must not hold the place.
    const last = all.length - slot(list.lastElementChild);
    return { first: firstBelow(all, line, slot(list.firstElementChild), last), last };
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  let delay = firstRest;
  /** The last moment of a scroll. */
  let moved = -Infinity;

  /** These had their real height one time, and the browser remembers it. */
  let known = new WeakSet<Element>();
  let width = 0;

  /**
   * Draws the messages above the point, up to two screens above the visible part. Firefox and WebKit draw a message only
   * when it comes into view. That is too late: its real height would move the text for one picture. It draws only if a new
   * message is nearer than `soon`, in screens.
   */
  const drawAbove = (point: Point, soon = 0.5): boolean => {
    if (anchored) return false;
    if (width !== list.clientWidth) known = new WeakSet();
    width = list.clientWidth;
    const { top } = view.getBoundingClientRect();
    const end = point.element.getBoundingClientRect().top;
    // Each time costs a layout of the list. So it draws many at once, and only when the reader comes near.
    const next = messagesFrom(top - Math.max(view.clientHeight, 600) * soon);
    let index = next.first;
    while (index < next.last && known.has(list.children[index] ?? list)) index += 1;
    const unknown = list.children[index];
    if (index >= next.last || !unknown || unknown.getBoundingClientRect().top >= end) return false;
    const { first, last } = messagesFrom(top - Math.max(view.clientHeight * 2, 1600));
    const drawn: HTMLElement[] = [];
    for (let at = first; at < last; at += 1) {
      const message = list.children[at];
      if (!(message instanceof HTMLElement) || message.contains(point.element)) break;
      if (known.has(message)) continue;
      if (message.getBoundingClientRect().top >= end) break;
      known.add(message);
      if (!isDrawn(message.firstElementChild)) drawn.push(message);
    }
    for (const message of drawn) message.style.setProperty('content-visibility', 'visible');
    // The browser needs one picture to remember the heights.
    if (drawn.length > 0)
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          for (const message of drawn) message.style.removeProperty('content-visibility');
        }),
      );
    return drawn.length > 0;
  };

  const mark = (): void => {
    points = [];
    position = view.scrollTop;
    full = view.scrollHeight;
    if (position >= 1 && anchored) return;
    const edge = view.getBoundingClientRect().top;
    const all = list.children;
    const { first, last } = messagesFrom(edge);
    let element = all[first];
    // In a high message, the place is the paragraph or the line in it.
    while (element) {
      const { top } = element.getBoundingClientRect();
      points.unshift({ element, top: top - edge });
      if (top >= edge) return;
      if (!isDrawn(element.firstElementChild)) break;
      const inner: Element[] = [...element.children].slice(0, 500);
      element = inner.find((part) => {
        const box = part.getBoundingClientRect();
        return box.height > 0 && box.bottom > edge + 1;
      });
    }
    // The browser did not draw this message yet, or only its empty lower edge is in view. Its height can still change,
    // so the next message is the better place.
    const next = first + 1 < last ? all[first + 1] : undefined;
    if (!next) return;
    const { top } = next.getBoundingClientRect();
    if (top < edge + view.clientHeight) points.unshift({ element: next, top: top - edge });
  };

  const hold = (draw: boolean): void => {
    // React can draw a part again, and then its message is still there.
    points = points.filter(({ element }) => element.isConnected);
    const [point] = points;
    if (!point) {
      mark();
      return;
    }
    // The reader can have scrolled since then, and that is no fault. But if the content got lower, the browser stops at its
    // new end, and that is no scroll of the reader.
    const { scrollTop, scrollHeight, clientHeight } = view;
    const cut = scrollTop < position && scrollHeight < full && scrollHeight - scrollTop - clientHeight < 2;
    const by = cut ? 0 : scrollTop - position;
    for (const each of points) each.top -= by;
    const gone = (): number =>
      point.element.getBoundingClientRect().top - view.getBoundingClientRect().top - point.top;
    let wrong = false;
    // Messages with new heights can bring more of them into the room above.
    for (let turn = 0; turn < 5; turn += 1) {
      const away = gone();
      // Relative, so that a scroll with the wheel or a finger goes on.
      if (Math.abs(away) >= 1) {
        wrong = true;
        view.scrollBy({ top: away, behavior: 'instant' });
      }
      // A browser can stop at the new end only after the first look, so a correction needs a second one.
      if (!(draw && drawAbove(point)) && Math.abs(away) < 1) break;
    }
    position = view.scrollTop;
    full = view.scrollHeight;
    // The wished place stays, because WebKit scrolls only by complete pixels and the rests would become a sum. At the
    // two ends of the list, the place cannot be reached.
    if (wrong && Math.abs(gone()) > 2) mark();
    // From here, the browser does it alone.
    if (anchored && position >= 1) points = [];
  };

  let frame = 0;
  /**
   * Follows the end for some more pictures. TRAP: with a zoom in Firefox, a scroll changes the height of the list for one
   * picture. Then it has the height again that the observer of the sizes knows already, and the observer says nothing.
   */
  const again = (pictures: number): void => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (points.length > 0) return;
      follow();
      if (pictures > 1) again(pictures - 1);
    });
  };
  /**
   * Draws the messages above before the reader comes to them. A correction in a scroll costs time, and WebKit on Linux stops
   * the turn of the wheel with it.
   */
  const rest = (): void => {
    timer = undefined;
    if (performance.now() - moved < rests) {
      later();
      return;
    }
    delay = rests;
    if (points.length > 0) {
      if (points[0] && drawAbove(points[0], 1.5)) hold(true);
      return;
    }
    // Something scrolled, and its event comes next.
    if (toGo(view) >= exact) return;
    // The end counts, and not the place. TRAP: at once, and not with the observer of the sizes. A turn of the wheel can come
    // before it, and then the list would remember a wrong place. New heights can bring more messages into the room above.
    mark();
    const [point] = points;
    points = [];
    if (!point) return;
    for (let turn = 0; turn < 5; turn += 1) {
      if (!drawAbove(point, 1.5)) break;
      follow();
      again(6);
    }
  };
  const later = (): void => {
    if (!anchored) timer ??= setTimeout(rest, delay);
  };

  return {
    mark: () => {
      moved = performance.now();
      mark();
    },
    // An observer of sizes must not change more sizes, or the browser reports a loop.
    hold: () => hold(false),
    changed: () => {
      if (points.length > 0) hold(true);
    },
    scrolled: (draw) => {
      moved = performance.now();
      later();
      // The event of a correction
      if (points.length > 0 && view.scrollTop === position) return;
      if (!anchored && points.length > 0) hold(draw);
      mark();
      // The reader comes to the messages above next.
      if (draw && points[0] && drawAbove(points[0])) hold(true);
    },
    forget: () => {
      points = [];
      later();
    },
    end: () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    },
  };
}
