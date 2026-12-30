// One set of listeners for all parts that open while the pointer is on a control. A control has only an attribute and one
// entry here, because a page can have hundreds of links with a card.

import { useLayoutEffect, useRef, type RefObject } from 'react';

interface Hover {
  openDelay: number;
  closeDelay: number;
  /** Opens or closes the part. */
  change: (open: boolean) => void;
  popup: () => Element | null;
}

/** The attribute of the control. Its value is the name of the entry. */
export const hoverAttribute = 'data-nd-hover';

const hovers = new Map<string, Hover>();
const pages = new WeakSet<Document>();

/** The control below the pointer. After a press or Escape, it opens nothing until the pointer leaves it. */
let over: Element | null = null;
/** What the pointer opened last. */
let opened: string | null = null;
let opening: ReturnType<typeof setTimeout> | undefined;
let closing: ReturnType<typeof setTimeout> | undefined;
/** The place of the last press or turn of the wheel. A page that moves below a still pointer opens nothing. */
let still: { x: number; y: number } | null = null;

function stay(): void {
  clearTimeout(closing);
  closing = undefined;
}

function end(): void {
  stay();
  const last = opened;
  opened = null;
  if (last !== null) hovers.get(last)?.change(false);
}

function enter(target: EventTarget | null): void {
  const element = target instanceof Element ? target : null;
  const control = element?.closest(`[${hoverAttribute}]`) ?? null;
  const name = control?.getAttribute(hoverAttribute) ?? null;
  const popup = opened === null ? null : hovers.get(opened)?.popup();
  // It closed in a different way.
  if (!popup) opened = null;
  if (opened !== null) {
    if (name === opened || popup?.contains(element)) stay();
    else closing ??= setTimeout(end, hovers.get(opened)?.closeDelay);
  }
  if (control === over) return;
  over = control;
  clearTimeout(opening);
  const next = name === null ? undefined : hovers.get(name);
  if (!next || name === opened || control?.matches(':disabled, [aria-disabled="true"]')) return;
  opening = setTimeout(() => {
    end();
    opened = name;
    next.change(true);
  }, next.openDelay);
}

/** A press opens the part itself, or does something else. */
function stop({ clientX, clientY }: MouseEvent): void {
  still = { x: clientX, y: clientY };
  clearTimeout(opening);
}

function listen(page: Document): void {
  pages.add(page);
  const options = { capture: true, passive: true };
  page.addEventListener(
    'pointerover',
    (event) => {
      // A finger opens with a press.
      if (event.pointerType === 'touch') return;
      if (still?.x === event.clientX && still.y === event.clientY) {
        over = event.target instanceof Element ? event.target.closest(`[${hoverAttribute}]`) : null;
        return;
      }
      still = null;
      enter(event.target);
    },
    options,
  );
  page.addEventListener(
    'pointerout',
    (event) => {
      if (event.relatedTarget === null && event.pointerType !== 'touch') enter(null);
    },
    options,
  );
  page.addEventListener('pointerdown', stop, options);
  page.addEventListener('wheel', stop, options);
}

interface HoverPart {
  openDelay: number;
  closeDelay: number;
  shown: boolean;
  /** The pointer or the focus opened it, so the pointer can close it. */
  light: boolean;
  change: (open: boolean, reason: 'hover') => boolean;
  popup: RefObject<Element | null>;
}

/** Opens a part while the pointer is on the control with this name, or on the part itself. */
export function useHover(
  name: string,
  on: boolean,
  { openDelay, closeDelay, shown, light, change, popup }: HoverPart,
): void {
  const latest = useRef<Hover['change']>(undefined);
  useLayoutEffect(() => {
    latest.current = (open) => {
      if (open ? !shown : light) change(open, 'hover');
    };
  });
  useLayoutEffect(() => {
    if (!on) return undefined;
    if (!pages.has(document)) listen(document);
    hovers.set(name, {
      openDelay,
      closeDelay,
      change: (open) => latest.current?.(open),
      popup: () => popup.current,
    });
    return () => {
      hovers.delete(name);
    };
  }, [name, on, openDelay, closeDelay, popup]);
}
