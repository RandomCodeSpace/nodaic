import { useEffect, type RefObject } from 'react';

let sizes: ResizeObserver | undefined;
const boxes = new WeakSet<Element>();

/** In a function without an element, or the observer would hold the first one for the life of the page. */
function watch(): ResizeObserver {
  sizes ??= new ResizeObserver((entries) => {
    for (const { target } of entries) update(boxes.has(target) ? target : target.parentElement);
  });
  return sizes;
}

/**
 * Gives a box a stop for the Tab key only while its content scrolls. All boxes of a page share one observer. A box that is not in
 * use has none. With `data-nd-stop`, the box has this name only while it is a stop.
 */
export function useScrollStop(box: RefObject<HTMLElement | null>, isUsed = true): void {
  useEffect(() => {
    const element = box.current;
    const content = element?.firstElementChild;
    if (!element || !content) return undefined;
    if (!isUsed) {
      element.removeAttribute('tabindex');
      return undefined;
    }
    const observer = watch();
    boxes.add(element);
    observer.observe(element);
    observer.observe(content);
    return () => {
      observer.unobserve(element);
      observer.unobserve(content);
    };
  }, [box, isUsed]);
}

function update(element: Element | null): void {
  if (!(element instanceof HTMLElement)) return;
  const scrolls =
    element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1;
  const name = element.dataset['ndStop'];
  if (scrolls) {
    element.tabIndex = 0;
    if (name) element.setAttribute('aria-label', name);
    // The focus must not go away because the window became wider.
  } else if (document.activeElement !== element) {
    element.removeAttribute('tabindex');
    if (name !== undefined) element.removeAttribute('aria-label');
  }
}
