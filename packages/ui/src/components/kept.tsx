// A window that keeps its content while it is closed. The closed content is hidden, its effects are off, and React does not
// draw it. This is `Activity` of React 19.2. Without it, the content is new at each opening.

import * as React from 'react';
import { memo, useRef, useState, type ReactElement, type ReactNode, type RefObject } from 'react';
import { onPage } from './page-events.ts';
import { portalAttribute } from './portal-context.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

// A bundler refuses the name in an import, if the React of the application does not have it.
const { Activity }: Partial<typeof React> = { ...React };

export const canKeep = Activity !== undefined;

/** The last content that was open. A change around a closed window does not draw it. */
const Last = memo(
  ({ children }: { open: boolean; children: ReactNode }): ReactNode => children,
  (_, { open }) => !open,
);

/** In the page only while it is open, or with `keeps`, from the first opening on. */
export function Kept({
  open,
  keeps,
  children,
}: {
  open: boolean;
  keeps: boolean;
  children: ReactElement;
}): ReactElement | null {
  const [known, setKnown] = useState(false);
  if (open && keeps && !known) setKnown(true);
  if (!Activity || !keeps) return open ? children : null;
  if (!open && !known) return null;
  return (
    <Activity mode={open ? 'visible' : 'hidden'}>
      <Last open={open}>{children}</Last>
    </Activity>
  );
}

const closed = new WeakSet<Element>();

/** It is in a kept window that is not open again yet: the effects of the content run before those of the window. */
export function comesBefore(place: Element): boolean {
  for (let at: Element | null = place; at; at = at.parentElement) if (closed.has(at)) return true;
  return false;
}

/** Keeps the state of an element, where a browser can do it. */
function moveToEnd(place: Element, parent: Element): void {
  if ('moveBefore' in parent && typeof parent.moveBefore === 'function') parent.moveBefore(place, null);
  else parent.append(place);
}

/** A kept window opens as a new one: it is the last of the page. The boxes in it are where the person left them. */
export function useKeptPlace(popup: RefObject<HTMLElement | null>, kind: string, keeps: boolean): void {
  const places = useRef<Map<Element, [number, number]>>(null);
  useLayoutEffect(() => {
    const element = popup.current;
    const place = element?.closest(`[${portalAttribute}]`);
    if (!keeps || !element || !place) return undefined;
    if (closed.delete(place)) {
      element.setAttribute('data-nd-popup', kind);
      const parent = place.parentElement;
      if (parent && parent.lastElementChild !== place) moveToEnd(place, parent);
      for (const [box, [left, top]] of places.current ?? [])
        if (element.contains(box)) box.scrollTo({ left, top, behavior: 'instant' });
    }
    const known = (places.current ??= new Map());
    // A browser can forget the place of a hidden box.
    const end = onPage('scroll', ({ target }) => {
      if (target instanceof Element && element.contains(target))
        known.set(target, [target.scrollLeft, target.scrollTop]);
    });
    return () => {
      end();
      closed.add(place);
      element.removeAttribute('data-nd-popup');
    };
  }, [popup, kind, keeps]);
}
