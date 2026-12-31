// Follows the scroll position of a diff. It says which slices have rows, and keeps the place of reading, the selection
// and the one tab stop while rows and text take the place of each other. It works on the elements, so a scroll does not
// render anything if no slice comes near.

import type { DiffPlace } from './diff-lines.ts';

/** The first line on the screen, and how far it is from the edge in pixels. */
export interface DiffPosition extends DiffPlace {
  offset: number;
}

/** A slice as it is in the page. */
export interface Shown {
  element: HTMLElement;
  /** The text of each part: a line, the bar of a hunk or a comment. */
  texts: readonly string[];
  /** With rows, each part is an element. Without rows, all parts are one text. */
  rows: boolean;
  /** The estimated height in lines. */
  lines: number;
  /** Changes with the content. */
  content: object;
}

export interface Host {
  /** The element that has the slices. */
  view: HTMLElement;
  /** The view scrolls, and not the page. */
  box: boolean;
  shown: () => readonly Shown[];
  /** The slices with rows. */
  current: () => ReadonlySet<number>;
  /** Draws these slices with rows, before it returns. */
  show: (slices: ReadonlySet<number>) => void;
  find: (place: DiffPlace) => readonly [slice: number, part: number] | undefined;
  /** The first line at or after a part. */
  placeAt: (slice: number, part: number) => DiffPlace | undefined;
  onPosition: (position: DiffPosition) => void;
}

export interface Follower {
  /** The content of the slices is new. */
  update: () => void;
  /** Takes the focus if its button went away. */
  keepFocus: () => void;
  goTo: (target: DiffPosition) => void;
  /** Gives the focus to the button of a line. */
  focus: (place: DiffPlace) => void;
  /** Moves the focus from the button of a line. True if the key does that. */
  move: (button: Element, key: string) => boolean;
  end: () => void;
}

/** The height of one line in pixels, before the styles are there. */
const lineHeight = 21;
const lineButton = '.nd-diff-add';

export function followDiff(host: Host): Follower {
  const { view } = host;
  const scroller = host.box ? view : scrollerOf(view);
  const root = scroller ?? document.documentElement;
  const frame = (): { top: number; bottom: number } => {
    if (!scroller) return { top: 0, bottom: document.documentElement.clientHeight };
    const { top } = scroller.getBoundingClientRect();
    const start = top + scroller.clientTop;
    return { top: start, bottom: start + scroller.clientHeight };
  };

  // --- The place of reading ---

  interface Anchor {
    place: DiffPlace | undefined;
    /** Where in the line the edge is, from 0 to 1. A long line has more or fewer rows with a new width. */
    into: number;
    /** The distance to the edge of the frame, and to the start of the diff. */
    top: number;
    depth: number;
    end: boolean;
  }
  let anchor: Anchor | undefined;
  /** The position after the last scroll or the last correction. */
  let position = root.scrollTop;
  /**
   * The last scroll went farther than one screen, for example to a text that the browser found. This text is not at the
   * edge, so the line in the middle stays in its place.
   */
  let jumped = false;
  /** The keys End and Home scroll in many steps. A correction in the middle would stop them. */
  let goal: 'end' | 'start' | undefined;
  const anchors = CSS.supports('overflow-anchor', 'none');

  const start = (): number => view.getBoundingClientRect().top - (host.box ? view.scrollTop : 0);

  const topOf = (place: DiffPlace | undefined, into = 0): number | undefined => {
    if (!place) return view.getBoundingClientRect().bottom;
    const found = host.find(place);
    const slice = found && host.shown()[found[0]];
    const top = slice && topOfPart(slice, found[1]);
    return slice && top !== undefined && into ? top + into * (bottomOfPart(slice, found[1]) - top) : top;
  };

  const scrollTo = (top: number): void => {
    root.scrollTop = top;
    position = root.scrollTop;
  };

  /** The heights that the last step had. */
  const sizes = new WeakMap<Element, number>();
  let total = 0;
  const heightOfAll = (): number => (host.box ? view.scrollHeight : view.getBoundingClientRect().height);
  const keepSizes = (): void => {
    for (const { element } of host.shown()) sizes.set(element, element.getBoundingClientRect().height);
    total = heightOfAll();
  };

  /**
   * The position is new. A browser can give a slice its real height before it tells about the scroll, and then the
   * lines are not where the user or the find function went.
   */
  const followScroll = (): void => {
    const way = Math.abs(root.scrollTop - position);
    if (way < 1) return;
    jumped = way > root.clientHeight;
    position = root.scrollTop;
    const grown = heightOfAll() - total;
    if (Math.abs(grown) < 0.5) return;
    if (goal === 'end' || position + root.clientHeight >= root.scrollHeight - grown - 1.5)
      scrollTo(root.scrollHeight);
    else {
      const { top, bottom } = frame();
      const line = (jumped ? (top + bottom) / 2 : top) - start();
      // How far each slice moved, and the one that was at the line
      const moved: number[] = [];
      let above = 0;
      let shift = 0;
      let at = -1;
      for (const { element } of host.shown()) {
        const now = element.getBoundingClientRect().height;
        const old = sizes.get(element) ?? now;
        moved.push(shift);
        above += old;
        if (at < 0 && above > line) at = moved.length - 1;
        shift += now - old;
      }
      // If the marked text is on the screen, the browser knew the heights. If it was there before, it comes back.
      const by = !jumped
        ? moved[at]
        : markedOnScreen()
          ? 0
          : (moved[markedOnScreen((slice) => moved[slice] ?? 0)?.slice ?? at] ?? 0);
      // What is below the diff is on the screen, and then the browser holds that.
      const free = host.box || !anchors || view.getBoundingClientRect().bottom >= bottom;
      if (free && by) scrollTo(position + by);
    }
    keepSizes();
  };

  /**
   * The focus or the first end of the selection that is on the screen, or that was there before its slice moved. After a
   * jump, this is the box that opened, or where the find function went.
   */
  const markedOnScreen = (movedBy: (slice: number) => number = () => 0): Point | undefined => {
    const slices = host.shown();
    const { top, bottom } = frame();
    const { activeElement } = document;
    const focus = activeElement && activeElement !== view ? pointAt(slices, activeElement, 0) : undefined;
    return [focus, ...(readSelection(slices)?.map(({ point }) => point) ?? [])].find((point) => {
      const slice = point && slices[point.slice];
      const now = slice && topOfPart(slice, point.part);
      const at = now === undefined ? Number.NaN : now - movedBy(point?.slice ?? 0);
      return at >= top - 1 && at < bottom;
    });
  };

  /** The part that is at a height of the screen. */
  const partAt = (line: number): Pick<Point, 'slice' | 'part'> | undefined => {
    const slices = host.shown();
    const slice = lastBefore(slices.length, line, (at) => slices[at]?.element.getBoundingClientRect().top);
    const shown = slices[slice];
    return shown && { slice, part: lastBefore(shown.texts.length, line, (at) => topOfPart(shown, at)) };
  };

  const remember = (): void => {
    const edge = frame().top;
    const zero = start();
    const slices = host.shown();
    anchor = undefined;
    // The start is on the screen, so nothing above it can move.
    if (zero >= edge || slices.length === 0) return;
    const end = root.scrollHeight - root.clientHeight - root.scrollTop <= 1;
    if (!host.box && view.getBoundingClientRect().bottom <= edge) {
      const top = topOf(undefined) ?? 0;
      anchor = { place: undefined, into: 0, top: top - edge, depth: top - zero, end };
      return;
    }
    // First the marked text. In Firefox, a look at the letters of a skipped slice gives this slice its real height, and
    // then the marked text below it is not on the screen.
    const line = jumped ? (edge + frame().bottom) / 2 : edge;
    const found = (jumped ? markedOnScreen() : undefined) ?? partAt(line);
    if (!found) return;
    const place = host.placeAt(found.slice, found.part);
    const [first, last] = [topOf(place), topOf(place, 1)];
    if (!place || first === undefined || last === undefined) return;
    const into = Math.min(1, Math.max(0, (line - first) / (last - first || 1)));
    const top = first + into * (last - first);
    anchor = { place, into, top: top - edge, depth: top - zero, end };
  };

  /** Sees what the browser did since the last step: a scroll, or new heights. Each browser has its own order of events. */
  const look = (): void => {
    if (Math.abs(root.scrollTop - position) >= 1) {
      followScroll();
      remember();
    } else if (Math.abs(heightOfAll() - total) >= 0.5) hold(false);
    else remember();
  };

  /** Puts the line back where it was. `fresh` says that the lines are new, and not only their heights. */
  const hold = (fresh: boolean): void => {
    if (goal === 'start' && anchor) scrollTo(0);
    else if (anchor && !fresh && (anchor.end || goal === 'end')) scrollTo(root.scrollHeight);
    else if (anchor) {
      const top = topOf(anchor.place, anchor.into);
      const moved = top === undefined ? 0 : top - frame().top - anchor.top;
      const grown = top === undefined ? 0 : top - start() - anchor.depth;
      // Something above the diff can also move it, or the browser holds what is below it. Then this must do nothing.
      const own = grown > 0 ? Math.min(grown, Math.max(0, moved)) : Math.max(grown, Math.min(0, moved));
      const by = fresh ? moved : own;
      if (Math.abs(by) >= 0.5) scrollTo(root.scrollTop + by);
    }
    remember();
    keepSizes();
  };

  // --- The heights ---

  /** The slices that are less than one screen away. */
  let near = new Set<number>();
  const heights = new WeakMap<object, number>();
  const known = new WeakMap<Element, string>();
  let width = view.clientWidth;
  let later = 0;
  /**
   * A slice that is far away has the measured height, or an estimate. The browser can also keep a height itself, but
   * this would be the one of the text. It is not a fixed height, because the browser can look for a text there.
   */
  const setHeights = (): void => {
    const line = Number.parseFloat(getComputedStyle(view).lineHeight) || lineHeight;
    for (const [at, { element, lines, content, rows }] of host.shown().entries()) {
      const height = `${String(heights.get(content) ?? lines * line)}px`;
      const far = rows || near.has(at) ? '' : height;
      if (known.get(element) === height + far) continue;
      known.set(element, height + far);
      element.style.setProperty('contain-intrinsic-block-size', height);
      element.style.minBlockSize = far;
    }
  };
  const measure = (elements?: ReadonlySet<Element>): void => {
    for (const { element, content, rows } of host.shown())
      if (rows && (!elements || elements.has(element)))
        heights.set(content, element.getBoundingClientRect().height);
    setHeights();
  };

  // --- Rows near the screen ---

  /** The window lost the focus, for example to the find function of the browser. */
  let away = false;
  let waiting = false;
  let input = -Infinity;

  const settle = (): void => {
    const slices = host.shown();
    const current = host.current();
    const next = new Set(near);
    const selection = document.getSelection();
    const inUse = [document.activeElement, selection?.anchorNode, selection?.focusNode];
    for (const at of current) {
      const element = slices[at]?.element;
      if (element && inUse.some((node) => node && element.contains(node))) next.add(at);
    }
    // The browser marks a text that it found, and the page cannot know where. So this text stays while it is on the
    // screen and nobody uses the page.
    waiting = false;
    if (away && performance.now() - input > 1000) {
      // Safari gives the slices their real heights first, and then the found text is not where it was.
      look();
      const { top, bottom } = frame();
      for (const at of near) {
        const box = slices[at]?.element.getBoundingClientRect();
        if (current.has(at) || !box || box.bottom <= top || box.top >= bottom) continue;
        next.delete(at);
        waiting = true;
      }
    }
    if (next.size !== current.size || [...next].some((at) => !current.has(at))) draw(next);
    else setHeights();
    watchSizes();
  };

  const draw = (next: ReadonlySet<number>): void => {
    look();
    const ends = readSelection(host.shown());
    const old = host.current();
    host.show(next);
    if (ends) writeSelection(host.shown(), ends);
    const slices = host.shown();
    measure(new Set([...next].filter((at) => !old.has(at)).flatMap((at) => slices[at]?.element ?? [])));
    hold(false);
    chooseStop();
  };

  const watchPlace = new IntersectionObserver(
    (entries) => {
      const places = new Map(host.shown().map(({ element }, at) => [element as Element, at]));
      for (const { target, isIntersecting } of entries) {
        const at = places.get(target);
        if (at === undefined) continue;
        if (isIntersecting) near.add(at);
        else near.delete(at);
      }
      settle();
    },
    // In a frame, the browser ignores the margin without a root.
    { root: scroller ?? (window.parent === window ? null : document), rootMargin: '100% 0px' },
  );
  let hidden: readonly HTMLElement[] = [];
  const showHidden = (): void => {
    cancelAnimationFrame(later);
    for (const element of hidden) element.style.removeProperty('content-visibility');
    hidden = [];
  };
  /** Each height was for the old width. */
  const forgetHeights = (): void => {
    const slices = host.shown();
    for (const { content } of slices) heights.delete(content);
    measure();
    look();
    // The browser forgets its own height only if it does not show the slice for one step.
    hidden = slices.filter(({ rows }, at) => !rows && !near.has(at)).map(({ element }) => element);
    for (const element of hidden) element.style.setProperty('content-visibility', 'hidden');
    later = requestAnimationFrame(showHidden);
  };
  const watchSize = new ResizeObserver((entries) => {
    if (view.clientWidth === width) measure(new Set(entries.map(({ target }) => target)));
    else {
      width = view.clientWidth;
      showHidden();
      // In this step of the browser, no other height may change.
      later = requestAnimationFrame(forgetHeights);
    }
    look();
  });
  let sized: ReadonlySet<Element> = new Set();
  /**
   * Chromium gives a far slice its real height some time before it comes near. The other browsers do it only at the edge
   * of the screen, and Safari reports a fault if a script watches such a slice.
   */
  let early = false;
  const watchSizes = (): void => {
    const slices = host.shown();
    early ||= slices.some(
      ({ element, rows }, at) =>
        !rows &&
        !near.has(at) &&
        (near.has(at - 1) || near.has(at + 1)) &&
        element.firstElementChild?.checkVisibility({ contentVisibilityAuto: true }) === true,
    );
    const all = new Set<Element>(slices.filter(({ rows }) => rows || early).map(({ element }) => element));
    for (const element of sized) if (!all.has(element)) watchSize.unobserve(element);
    for (const element of all) if (!sized.has(element)) watchSize.observe(element);
    sized = all;
  };

  let watched: readonly Element[] = [];
  const watch = (): void => {
    const elements = host.shown().map(({ element }) => element);
    if (elements.length === watched.length && elements.every((element, at) => element === watched[at]))
      return;
    const all = new Set<Element>(elements);
    const old = new Set<Element>(watched);
    for (const element of old) if (!all.has(element)) watchPlace.unobserve(element);
    for (const element of all) if (!old.has(element)) watchPlace.observe(element);
    near = new Set([...near].filter((at) => at < elements.length));
    watched = elements;
  };

  // --- One tab stop for all lines ---

  let stop: HTMLElement | undefined;
  const setStop = (next: HTMLElement | undefined): void => {
    if (stop === next) return;
    if (stop) stop.tabIndex = -1;
    stop = next;
    if (stop) stop.tabIndex = 0;
  };
  const chooseStop = (): void => {
    if (stop && view.contains(stop)) return;
    const edge = frame().top;
    let first: HTMLElement | undefined;
    for (const { element, rows } of host.shown()) {
      const button = rows ? element.querySelector<HTMLElement>(lineButton) : null;
      if (!button) continue;
      first = button;
      if (element.getBoundingClientRect().bottom > edge) break;
    }
    setStop(first);
  };
  const buttonsOf = (at: number): HTMLElement[] => {
    if (!host.current().has(at)) draw(new Set([...host.current(), at]));
    return [...(host.shown()[at]?.element.querySelectorAll<HTMLElement>(lineButton) ?? [])];
  };

  // --- Events ---

  let timer = 0;
  const tell = (): void => {
    if (!timer) return;
    clearTimeout(timer);
    timer = 0;
    const line = anchor?.place ?? host.placeAt(0, 0);
    const top = line && topOf(line);
    if (line && top !== undefined) host.onPosition({ ...line, offset: Math.round(top - frame().top) });
  };
  const onScroll = (): void => {
    look();
    if (waiting) settle();
    if (!host.box) return;
    clearTimeout(timer);
    timer = window.setTimeout(tell, 150);
  };
  const onInput = (event: Event): void => {
    // The keys for the find function can still come while the window has no focus. Only a scroll by hand is the person.
    if (!away || event.type === 'wheel' || event.type === 'touchmove') input = performance.now();
    goal = undefined;
    if (!(event instanceof KeyboardEvent) || !(event.target instanceof Element)) return;
    if (event.target.matches('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'End' || (event.metaKey && event.key === 'ArrowDown')) goal = 'end';
    else if (event.key === 'Home' || (event.metaKey && event.key === 'ArrowUp')) goal = 'start';
  };
  const onBlur = (): void => {
    away = true;
    // What came before opened the find function, for example its keys.
    input = -Infinity;
  };
  const onFocus = (): void => {
    away = false;
    if (waiting) settle();
  };
  /** The button of a part can go away with its part. Then the focus stays in the diff. */
  let focused: EventTarget | null = null;
  const onFocusIn = ({ target }: FocusEvent): void => {
    focused = target;
    if (target instanceof HTMLElement && target.matches(lineButton)) setStop(target);
  };
  const onFocusOut = ({ target }: FocusEvent): void =>
    queueMicrotask(() => {
      if (target === focused && target instanceof Element && target.isConnected) focused = null;
    });
  const keepFocus = (): void => {
    if (!(focused instanceof Element) || focused.isConnected) return;
    focused = null;
    if (document.activeElement === document.body) view.focus({ preventScroll: true });
  };
  const place: EventTarget = scroller ?? document;
  const passive = { passive: true, capture: true };
  const inputs = ['wheel', 'touchmove', 'pointerdown', 'keydown'];
  place.addEventListener('scroll', onScroll, { passive: true });
  view.addEventListener('focusin', onFocusIn);
  view.addEventListener('focusout', onFocusOut);
  for (const name of inputs) window.addEventListener(name, onInput, passive);
  window.addEventListener('blur', onBlur);
  window.addEventListener('focus', onFocus);

  return {
    update: () => {
      watch();
      measure();
      watchSizes();
      hold(true);
      chooseStop();
    },
    keepFocus,
    goTo: (target) => {
      const top = topOf(target);
      if (top === undefined) return;
      scrollTo(root.scrollTop + top - frame().top - target.offset);
      remember();
    },
    focus: (target) => {
      const found = host.find(target);
      if (!found) return;
      const slice = host.shown()[found[0]];
      if (slice?.rows) slice.element.children[found[1]]?.querySelector<HTMLElement>(lineButton)?.focus();
    },
    move: (button, key) => {
      const slices = host.shown();
      const at = slices.findIndex(({ element }) => element.contains(button));
      const step = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0;
      let next: HTMLElement | undefined;
      if (step) {
        const own = buttonsOf(at);
        next = own[own.findIndex((element) => element === button) + step];
        for (let other = at + step; !next && slices[other]; other += step)
          next = buttonsOf(other).at(step > 0 ? 0 : -1);
      } else if (key === 'Home') next = buttonsOf(0)[0];
      else if (key === 'End') next = buttonsOf(slices.length - 1).at(-1);
      else return false;
      next?.focus();
      return true;
    },
    end: () => {
      tell();
      showHidden();
      watchPlace.disconnect();
      watchSize.disconnect();
      place.removeEventListener('scroll', onScroll);
      view.removeEventListener('focusin', onFocusIn);
      view.removeEventListener('focusout', onFocusOut);
      for (const name of inputs) window.removeEventListener(name, onInput, passive);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    },
  };
}

/** The part of the application that scrolls, or nothing for the page. */
function scrollerOf(element: Element): HTMLElement | null {
  for (let at = element.parentElement; at && at !== document.body; at = at.parentElement)
    if (at !== document.documentElement && /auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
  return null;
}

/** The last of `count` things that starts at the edge or before it. */
function lastBefore(count: number, edge: number, topAt: (at: number) => number | undefined): number {
  let [low, high] = [0, count - 1];
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if ((topAt(middle) ?? Infinity) <= edge + 0.5) low = middle;
    else high = middle - 1;
  }
  return low;
}

// --- From a place in the page to a place in the data, and back ---

interface Point {
  slice: number;
  part: number;
  char: number;
}

/** The place of a part in the one text of its slice. */
function startOf({ texts }: Shown, part: number): number {
  let at = part;
  for (const text of texts.slice(0, part)) at += text.length;
  return at;
}

function textOf(slice: Shown): Node | null {
  return slice.element.querySelector('.nd-diff-text')?.firstChild ?? null;
}

function topOfPart(slice: Shown, part: number): number | undefined {
  if (slice.rows) return slice.element.children[part]?.getBoundingClientRect().top;
  const text = textOf(slice);
  if (!text) return undefined;
  const range = document.createRange();
  range.setStart(text, startOf(slice, part));
  range.setEnd(text, Math.min(text.textContent?.length ?? 0, startOf(slice, part) + 1));
  const letter = range.getClientRects()[0];
  if (!letter) return slice.element.getBoundingClientRect().top;
  // A letter is lower than its line.
  const line = Number.parseFloat(getComputedStyle(slice.element).lineHeight);
  return letter.top - (line - letter.height) / 2;
}

function bottomOfPart(slice: Shown, part: number): number {
  const next = part + 1 < slice.texts.length ? topOfPart(slice, part + 1) : undefined;
  return next ?? slice.element.getBoundingClientRect().bottom;
}

function pointAt(slices: readonly Shown[], node: Node, offset: number): Point | undefined {
  const at = slices.findIndex(({ element }) => element.contains(node));
  const slice = slices[at];
  if (!slice) return undefined;
  if (!slice.rows) {
    const text = textOf(slice);
    let char = node === text ? offset : offset === 0 ? 0 : (text?.textContent?.length ?? 0);
    let part = 0;
    for (const { length } of slice.texts) {
      if (char <= length || part === slice.texts.length - 1) break;
      char -= length + 1;
      part++;
    }
    return { slice: at, part, char };
  }
  if (node === slice.element) return { slice: at, part: Math.min(offset, slice.texts.length), char: 0 };
  let row: Node | null = node;
  while (row && row.parentNode !== slice.element) row = row.parentNode;
  const part = [...slice.element.children].findIndex((element) => element === row);
  const own = row instanceof Element ? row.querySelector('[data-nd-text]') : null;
  if (!own) return { slice: at, part, char: 0 };
  const range = document.createRange();
  range.selectNodeContents(own);
  if (range.comparePoint(node, offset) < 0) return { slice: at, part, char: 0 };
  if (range.comparePoint(node, offset) === 0) range.setEnd(node, offset);
  return { slice: at, part, char: range.toString().length };
}

function nodeAt(slices: readonly Shown[], { slice: at, part, char }: Point): [Node, number] | undefined {
  const slice = slices[at];
  if (!slice) return undefined;
  if (!slice.rows) {
    const text = textOf(slice);
    return text ? [text, Math.min(startOf(slice, part) + char, text.textContent?.length ?? 0)] : undefined;
  }
  const own = slice.element.children[part]?.querySelector('[data-nd-text]');
  if (!own) return [slice.element, Math.min(part, slice.element.childNodes.length)];
  const walker = document.createTreeWalker(own, NodeFilter.SHOW_TEXT);
  let rest = char;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const length = node.textContent?.length ?? 0;
    if (rest <= length) return [node, rest];
    rest -= length;
  }
  return [own, own.childNodes.length];
}

/** An end of the selection. Outside of the lines, it has no point. */
interface End {
  point: Point | undefined;
  node: Node;
  offset: number;
}

function readSelection(slices: readonly Shown[]): readonly [End, End] | undefined {
  const selection = document.getSelection();
  if (!selection?.anchorNode || !selection.focusNode || selection.isCollapsed) return undefined;
  const { anchorNode, anchorOffset, focusNode, focusOffset } = selection;
  const from = { point: pointAt(slices, anchorNode, anchorOffset), node: anchorNode, offset: anchorOffset };
  const to = { point: pointAt(slices, focusNode, focusOffset), node: focusNode, offset: focusOffset };
  return from.point || to.point ? [from, to] : undefined;
}

function writeSelection(slices: readonly Shown[], ends: readonly [End, End]): void {
  const selection = document.getSelection();
  const [from, to] = ends.map(({ point, node, offset }) =>
    point ? nodeAt(slices, point) : ([node, offset] as const),
  );
  if (!selection || !from || !to) return;
  const same =
    selection.anchorNode === from[0] &&
    selection.anchorOffset === from[1] &&
    selection.focusNode === to[0] &&
    selection.focusOffset === to[1];
  if (!same) selection.setBaseAndExtent(from[0], from[1], to[0], to[1]);
}

export interface SelectedPart {
  slice: number;
  part: number;
  text: string;
}

/** The selected parts from the first to the last one, or nothing if an end is outside of the lines. */
export function selectedParts(slices: readonly Shown[]): readonly SelectedPart[] | undefined {
  const [a, b] = readSelection(slices)?.map(({ point }) => point) ?? [];
  if (!a || !b) return undefined;
  const forward = (a.slice - b.slice || a.part - b.part || a.char - b.char) <= 0;
  const [first, last] = forward ? [a, b] : [b, a];
  const result: SelectedPart[] = [];
  for (let slice = first.slice; slice <= last.slice; slice++)
    for (const [part, text] of (slices[slice]?.texts ?? []).entries()) {
      const start = slice === first.slice ? part - first.part : 1;
      const end = slice === last.slice ? part - last.part : -1;
      if (start < 0 || end > 0) continue;
      const own = text.slice(start === 0 ? first.char : 0, end === 0 ? last.char : undefined);
      result.push({ slice, part, text: own });
    }
  return result;
}

/** The slice and the part of an element in a row. */
export function partOf(slices: readonly Shown[], element: Element): readonly [number, number] | undefined {
  const point = pointAt(slices, element, 0);
  return point && [point.slice, point.part];
}
