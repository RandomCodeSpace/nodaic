/** The parts and the texts that are outside of this element at its two sides. What a box cuts or scrolls does not count. */
export function outside(root: Element): string[] {
  const { left, right } = root.getBoundingClientRect();
  const isCut = (element: Element | null): boolean => {
    for (let box = element; box && box !== root; box = box.parentElement)
      if (box.matches('.nd-hidden') || getComputedStyle(box).overflowX !== 'visible') return true;
    return false;
  };
  const faults: string[] = [];
  const look = (rects: Iterable<DOMRect>, name: string): void => {
    for (const rect of rects)
      if (rect.width > 0 && (rect.left < left - 1 || rect.right > right + 1))
        faults.push(
          `${name}: ${String(Math.round(rect.left - left))} to ${String(Math.round(rect.right - right))}`,
        );
  };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (isCut(node.parentElement)) continue;
    if (node instanceof Element)
      look([node.getBoundingClientRect()], node.getAttribute('class') ?? node.tagName);
    else {
      const range = document.createRange();
      range.selectNodeContents(node);
      look(range.getClientRects(), `text in ${node.parentElement?.getAttribute('class') ?? ''}`);
    }
  }
  return faults;
}

export const word = 'Donaudampfschifffahrtsgesellschaft'.repeat(6).slice(0, 200);
