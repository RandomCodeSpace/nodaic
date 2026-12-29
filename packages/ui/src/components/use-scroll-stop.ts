import { useEffect, type RefObject } from 'react';

let sizes: ResizeObserver | undefined;
const boxes = new WeakSet<Element>();

/** Gives a box a stop for the Tab key only while its content scrolls. All boxes of a page share one observer. */
export function useScrollStop(box: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const element = box.current;
    const content = element?.firstElementChild;
    if (!element || !content) return undefined;
    sizes ??= new ResizeObserver((entries) => {
      for (const { target } of entries) update(boxes.has(target) ? target : target.parentElement);
    });
    const observer = sizes;
    boxes.add(element);
    observer.observe(element);
    observer.observe(content);
    return () => {
      observer.unobserve(element);
      observer.unobserve(content);
    };
  }, [box]);
}

function update(element: Element | null): void {
  if (!(element instanceof HTMLElement)) return;
  const scrolls =
    element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1;
  if (scrolls) element.tabIndex = 0;
  // The focus must not go away because the window became wider.
  else if (document.activeElement !== element) element.removeAttribute('tabindex');
}
