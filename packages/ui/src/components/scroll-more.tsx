'use client';

import { useEffect, useRef, type ReactElement } from 'react';
import { onOwn } from './page-events.ts';
import { ChevronDownIcon } from './icons.tsx';
import { useWords } from './words.tsx';

/** The words on the soft edge. `true` is the normal text. */
export type MoreBelow = boolean | string;

/** With less than this below, the soft edge alone is there, so the words never cover the last row. */
const least = 48;

/**
 * Says at the lower edge of a box that there is more, and a press goes on by one view. It is the last child of the box. It is
 * only for the eye and the pointer: the keys and a screen reader scroll the box itself.
 */
export function ScrollMore({
  text,
  lowest = 128,
}: {
  text: string | true;
  /** In a box that is lower than this, in pixels, the words would take the place of the rows. */
  lowest?: number;
}): ReactElement {
  const words = useWords();
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const own = place.current;
    const box = own?.parentElement;
    if (!own || !box) return undefined;
    const update = (): void => {
      const rest = box.scrollHeight - box.clientHeight - box.scrollTop;
      box.toggleAttribute('data-more', rest > least && box.clientHeight > lowest);
    };
    const sizes = new ResizeObserver(update);
    const watch = (): void => {
      for (const part of box.children) if (part !== own) sizes.observe(part);
    };
    const parts = new MutationObserver(() => {
      watch();
      update();
    });
    // Its first message is the first look.
    sizes.observe(box);
    watch();
    parts.observe(box, { childList: true });
    const end = onOwn(box, 'scroll', update);
    return () => {
      sizes.disconnect();
      parts.disconnect();
      end();
      box.removeAttribute('data-more');
    };
  }, [lowest]);
  return (
    <div ref={place} className="nd-scroll-more nd" aria-hidden="true">
      <button
        type="button"
        tabIndex={-1}
        className="nd-scroll-more-button nd"
        // The focus stays where it is.
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          const box = place.current?.parentElement;
          // The last row of this view is the first one of the next view.
          box?.scrollBy({ top: Math.max(box.clientHeight - 80, 40), behavior: 'instant' });
        }}
      >
        {text === true ? words.moreBelow : text}
        <ChevronDownIcon />
      </button>
    </div>
  );
}
