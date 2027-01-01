import { useRef, type RefObject } from 'react';
import { isMark, nothingHasFocus, tabStops } from './tab-stops.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

/**
 * The nearest control: first behind the part and then before it, and first in the element around it. So the focus does
 * not go to the button that closes the window, if there is a different one beside the part.
 */
function neighbor(part: HTMLElement): HTMLElement | undefined {
  const root = part.parentElement?.closest<HTMLElement>('dialog, [role=dialog], main') ?? document.body;
  for (let around = part.parentElement; around; around = around.parentElement) {
    const stops = tabStops(around, (element) => !part.contains(element) && !isMark(element));
    const behind = stops.find(
      (stop) => (part.compareDocumentPosition(stop) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
    );
    const next = behind ?? stops.at(-1);
    if (next) return next;
    if (around === root) break;
  }
  return root.hasAttribute('tabindex') ? root : undefined;
}

/**
 * For a part of the page with a close button. The button goes away with the part, and then the focus must not go back to
 * the start of the page. Call the result directly before the closing.
 */
export function useCloseFocus(part: RefObject<HTMLElement | null>, open: boolean): () => void {
  const next = useRef<HTMLElement | undefined>(undefined);
  useLayoutEffect(() => {
    if (!open) return undefined;
    return () => {
      const target = next.current;
      next.current = undefined;
      // The part is still in the page here. If the application moves the focus itself, that is stronger.
      if (target)
        queueMicrotask(() => {
          // A dialog takes the focus itself if its control goes away.
          if (nothingHasFocus() || document.activeElement?.matches('[data-nd-popup]'))
            target.focus({ preventScroll: true });
        });
    };
  }, [open]);
  return () => {
    // Safari gives no focus to a button after a press with the mouse.
    const here = nothingHasFocus() || part.current?.contains(document.activeElement);
    next.current = part.current && here ? neighbor(part.current) : undefined;
  };
}
