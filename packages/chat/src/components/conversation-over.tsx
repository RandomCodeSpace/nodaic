'use client';

import { useFirst, useLayoutEffect, useScrollMark } from '@nodaic/ui/internal';
import { useRef, useState, type ReactElement, type ReactNode, type RefObject } from 'react';

const active = (): Element | null => (typeof document === 'undefined' ? null : document.activeElement);

/** A different view over the messages. Below it, the list keeps its place, and nobody can reach it. */
export function Over({
  view,
  children,
}: {
  view: RefObject<HTMLElement | null>;
  children: ReactNode;
}): ReactElement {
  useScrollMark();
  const box = useRef<HTMLDivElement>(null);
  // An element in the view can take the focus as soon as it is in the page, so this is the last moment to look.
  const [before] = useState(active);
  const isFirst = useFirst();
  useLayoutEffect(() => {
    const [own, list] = [box.current, view.current];
    if (!own || !list) return undefined;
    // The field below stays in use, so the focus stays there.
    const covered = own.parentElement?.contains(before) === true && !before?.closest('[data-nd-dock]');
    list.inert = true;
    if (isFirst() && covered && !own.contains(document.activeElement)) own.focus({ preventScroll: true });
    return () => {
      list.inert = false;
      const now = document.activeElement;
      // The person went to a different place, for example to the field. Then the focus stays there.
      if (now && now !== document.body && !own.contains(now)) return;
      queueMicrotask(() => {
        // React in its strict mode runs an effect two times, and the view is still there.
        if (own.isConnected) return;
        const back = before instanceof HTMLElement && before !== document.body && before.isConnected;
        (back ? before : list).focus({ preventScroll: true });
      });
    };
  }, [before, view, isFirst]);
  return (
    <div ref={box} className="nd-conversation-over nd" data-nd-over="" tabIndex={-1}>
      {children}
    </div>
  );
}
