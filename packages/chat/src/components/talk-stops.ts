// The keyboard in a conversation. A list of steps is one stop of the Tab key, and the arrow keys go from line to line in it.
// And the focus never goes to the start of the page because an entry or its button went away.
import { isRtl, nothingHasFocus, useLayoutEffect, wayAttribute } from '@nodaic/ui/internal';
import { useEffect, useState, type RefObject } from 'react';

const stopName = 'data-nd-stop';
/** The control of a line in a list of steps. `useStops` makes one of each list a stop. */
export const itemStop = { [stopName]: '', tabIndex: -1 };

const stopIn = (line: Element | undefined): HTMLElement | null =>
  line?.querySelector<HTMLElement>(`[${stopName}]`) ?? null;

const focusLine = (line: Element | undefined): boolean => {
  const own = stopIn(line);
  own?.focus({ preventScroll: true });
  own?.scrollIntoView({ block: 'nearest' });
  return own !== null;
};

/** Gives the focus to an element that has none of its own, until the focus goes away. */
export function focusOn(element: Element | null | undefined): void {
  if (!(element instanceof HTMLElement)) return;
  element.tabIndex = -1;
  element.addEventListener('blur', () => element.removeAttribute('tabindex'), { once: true });
  element.focus({ preventScroll: true });
}

/** The first control of a piece, or the piece itself. */
export function focusPiece(element: Element | undefined): void {
  const own = element?.querySelector<HTMLElement>(`:is(button, a[href]):not([${wayAttribute}])`);
  if (own) own.focus({ preventScroll: true });
  else focusOn(element);
}

export interface StopsOptions {
  view: RefObject<HTMLElement | null>;
  body: RefObject<HTMLElement | null>;
  /** The elements of the pieces in the page. */
  elementsOf: (body: HTMLElement) => readonly Element[];
  pieces: readonly { key: string; entry?: { id: string } | object }[];
  /** For each piece, the key of its box. */
  boxes: readonly string[];
  /** The first piece in the page. */
  first: number;
  /** Goes to a piece, and gives its element. */
  goTo: (key: string, arrive: (element: Element) => void) => void;
}

interface Stops {
  set: (options: StopsOptions) => void;
  /** New lines are in the page. */
  drawn: () => void;
  /** The list rests, and this is the first piece in view. */
  rested: (index: number | undefined) => void;
  watch: () => () => void;
}

function createStops(start: StopsOptions): Stops {
  let latest = start;
  const stops = new WeakMap<Element, HTMLElement>();
  /** The piece that has the focus. */
  let held: { key: string; id: string | undefined; at: number } | undefined;

  const elements = (): readonly Element[] => {
    const { body, elementsOf } = latest;
    return body.current ? elementsOf(body.current) : [];
  };
  const setStop = (box: Element, next: HTMLElement): void => {
    const old = stops.get(box);
    if (old === next) return;
    if (old) old.tabIndex = -1;
    next.tabIndex = 0;
    stops.set(box, next);
  };
  const update = (seen?: Element): void => {
    for (const box of latest.body.current?.querySelectorAll('.nd-talk-steps') ?? []) {
      const own = stops.get(box);
      const isSeen = seen !== undefined && box.contains(seen);
      if (own && box.contains(own) && (!isSeen || own === document.activeElement)) continue;
      const lines = [...box.children];
      const from = isSeen ? lines.slice(lines.indexOf(seen)) : lines;
      const next = from.map(stopIn).find((one) => one !== null) ?? stopIn(box);
      if (next) setStop(box, next);
    }
  };
  /** The first or the last line of the list, also if it is not in the page. */
  const goToEnd = (line: Element, step: 1 | -1): void => {
    const { boxes, pieces, first, goTo } = latest;
    let at = elements().indexOf(line) + first;
    const box = boxes[at];
    while (boxes[at + step] === box) at += step;
    const key = pieces[at]?.key;
    if (key === undefined) return;
    goTo(key, (element) => {
      let next: Element | null = element;
      while (next && !focusLine(next))
        next = step > 0 ? next.previousElementSibling : next.nextElementSibling;
    });
  };
  /** The focus went away with its element. */
  const keepFocus = (): void => {
    if (!held) return;
    const { pieces, first, view } = latest;
    const { key, id, at } = held;
    const same = pieces.findIndex((piece) => piece.key === key);
    if (same >= 0) held.at = same;
    if (!nothingHasFocus()) return;
    // A content that closed has its line, and an entry that is not there has the one after it.
    const line = same >= 0 ? same : pieces.findIndex((piece) => piece.key === id);
    const next = line >= 0 ? line : Math.min(at, pieces.length - 1);
    held = undefined;
    const element = elements()[next - first];
    if (element) focusPiece(element);
    else view.current?.focus({ preventScroll: true });
  };

  const press = (event: KeyboardEvent): void => {
    const { key, target } = event;
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (!(target instanceof HTMLElement)) return;
    const box = target.closest('.nd-talk-steps');
    const line = [...(box?.children ?? [])].find((one) => one.contains(target));
    // A content has its own keys. On a button with a menu, the arrow opens the menu.
    if (!box || !line || line.matches('.nd-talk-detail, .nd-talk-own')) return;
    const step = key === 'ArrowDown' || key === 'End' ? 1 : -1;
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const controls = [...line.querySelectorAll<HTMLElement>(`:is(button, a[href]):not([${wayAttribute}])`)];
      const next = controls[controls.indexOf(target) + ((key === 'ArrowRight') === isRtl(line) ? -1 : 1)];
      if (!next) return;
      next.focus({ preventScroll: true });
    } else if (key === 'ArrowDown' || key === 'ArrowUp') {
      if (target.hasAttribute('aria-haspopup')) return;
      const side = step > 0 ? 'nextElementSibling' : 'previousElementSibling';
      let next = line[side];
      while (next && !focusLine(next)) next = next[side];
      if (!next) return;
    } else if (key === 'Home' || key === 'End') goToEnd(line, step);
    else return;
    event.preventDefault();
  };

  return {
    set: (options) => {
      latest = options;
    },
    drawn: () => {
      update();
      keepFocus();
    },
    rested: (index) => {
      if (index !== undefined) update(elements()[index - latest.first]);
    },
    watch: () => {
      const { current: element } = latest.body;
      if (!element) return () => undefined;
      const enter = ({ target }: FocusEvent): void => {
        if (!(target instanceof HTMLElement)) return;
        const box = target.closest('.nd-talk-steps');
        if (box && target.hasAttribute(stopName)) setStop(box, target);
        const at = elements().findIndex((one) => one.contains(target)) + latest.first;
        const piece = latest.pieces[at];
        const entry = piece?.entry;
        held =
          piece && at >= latest.first
            ? { key: piece.key, id: entry && 'id' in entry ? entry.id : undefined, at }
            : undefined;
      };
      const leave = ({ target }: FocusEvent): void => {
        // An element that the page removes can also lose the focus with an event.
        queueMicrotask(() => {
          if (target instanceof Node && target.isConnected && !element.contains(document.activeElement))
            held = undefined;
        });
      };
      // The toolbar is a part of the line in the page, but not for React. So these are listeners of the page.
      element.addEventListener('keydown', press);
      element.addEventListener('focusin', enter);
      element.addEventListener('focusout', leave);
      return () => {
        element.removeEventListener('keydown', press);
        element.removeEventListener('focusin', enter);
        element.removeEventListener('focusout', leave);
        // The list is hidden, and it takes no focus when it shows again.
        held = undefined;
      };
    },
  };
}

export function useStops(options: StopsOptions): Pick<Stops, 'rested'> {
  const [stops] = useState(() => createStops(options));
  const { pieces, first } = options;
  useLayoutEffect(() => stops.set(options));
  useLayoutEffect(() => stops.drawn(), [stops, pieces, first]);
  useEffect(() => stops.watch(), [stops]);
  return stops;
}
