/**
 * Each edge and each line of the focus that a parent cuts. Many of our edges are a shadow or an outline just outside of the
 * box, and a parent that scrolls or cuts its content cuts them too. All is in one function, because the tests of the site
 * send it to the page.
 */
/* oxlint-disable unicorn/consistent-function-scoping -- the page gets only this function */
export function cutEdges(selector = 'body'): string[] {
  const root = document.querySelector(selector) ?? document.body;
  // A person moves the content of a graph, and the frame of a workspace hides the outer lines of its parts.
  const without = '.react-flow *, .nd-workspace-sidebar, .nd-workspace-panel';
  const sides = ['left', 'top', 'right', 'bottom'] as const;
  type Side = (typeof sides)[number];
  type Reach = Record<Side, number>;

  const nothing: Reach = { left: 0, top: 0, right: 0, bottom: 0 };

  /** How far the sharp edges of an element reach outside of it. A soft shadow can be cut, because nobody sees where it ends. */
  function reachOf(style: CSSStyleDeclaration): Reach {
    const reach = { ...nothing };
    const add = (x: number, y: number, size: number): void => {
      reach.left = Math.max(reach.left, size - x);
      reach.right = Math.max(reach.right, size + x);
      reach.top = Math.max(reach.top, size - y);
      reach.bottom = Math.max(reach.bottom, size + y);
    };
    for (const layer of style.boxShadow.split(/,(?![^(]*\))/)) {
      const [x = 0, y = 0, blur = 0, spread = 0] = [
        ...layer.replace(/\w+\([^)]*\)/, '').matchAll(/-?[\d.]+(?=px)/g),
      ].map(([value]) => Number(value));
      const seen = !/rgba\([^)]*, 0\)|transparent|none/.test(layer);
      if (seen && !layer.includes('inset') && blur < 1 && spread > 0) add(x, y, spread);
    }
    if (style.outlineStyle !== 'none' && !/rgba\([^)]*, 0\)/.test(style.outlineColor)) {
      const width = Number.parseFloat(style.outlineWidth) + Number.parseFloat(style.outlineOffset);
      if (width > 0) add(0, 0, width);
    }
    return reach;
  }

  /** The rectangle that stays visible, or undefined if this element does not cut its content. */
  function windowOf(element: Element): Partial<Record<Side, number>> | undefined {
    const style = getComputedStyle(element);
    const paint = /paint|strict|content/.test(style.contain) || style.contentVisibility === 'auto';
    const [x, y] = [style.overflowX !== 'visible' || paint, style.overflowY !== 'visible' || paint];
    if (!x && !y) return undefined;
    const box = element.getBoundingClientRect();
    const margin = style.overflowX === 'clip' || paint ? Number.parseFloat(style.overflowClipMargin) || 0 : 0;
    const border = (side: Side): number => Number.parseFloat(style.getPropertyValue(`border-${side}-width`));
    return {
      ...(x ? { left: box.left + border('left') - margin, right: box.right - border('right') + margin } : {}),
      ...(y ? { top: box.top + border('top') - margin, bottom: box.bottom - border('bottom') + margin } : {}),
    };
  }

  const nameOf = (element: Element): string =>
    `${element.tagName.toLowerCase()}.${(element.getAttribute('class') ?? '').replace(/ ?\bnd\b$/, '')}`;

  function cutsOf(element: Element, what: string): string[] {
    const reach = reachOf(getComputedStyle(element));
    if (sides.every((side) => reach[side] === 0)) return [];
    const box = element.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return [];
    for (let at = element.parentElement; at && at !== root && at !== document.body; at = at.parentElement) {
      // A popup in the top layer, or at a fixed place, is in no box that cuts.
      if (getComputedStyle(element).position === 'fixed') return [];
      const view = windowOf(at);
      if (!view) continue;
      const cut = sides.filter((side) => {
        const limit = view[side];
        if (limit === undefined || reach[side] === 0) return false;
        const inward = side === 'left' || side === 'top' ? 1 : -1;
        // Content that is scrolled away is not at the edge.
        const room = (box[side] - limit) * inward;
        return room > -0.5 && room < reach[side] - 0.3;
      });
      if (cut.length > 0) return [`${what} of ${nameOf(element)} at ${cut.join(', ')} in ${nameOf(at)}`];
    }
    return [];
  }

  const faults = new Set<string>();
  for (const element of root.querySelectorAll(`:not(${without})`))
    for (const fault of cutsOf(element, 'edge')) faults.add(fault);
  for (const element of root.querySelectorAll<HTMLElement>(
    ':is(a[href], button, input, select, textarea, summary, [tabindex="0"]):not(:disabled, [type=hidden])',
  )) {
    if (element.matches(without)) continue;
    element.focus({ focusVisible: true, preventScroll: true });
    if (document.activeElement !== element) continue;
    // The line can be on a part around the control.
    for (let at: Element | null = element; at && at !== root; at = at.parentElement)
      if (!at.matches(without))
        for (const fault of cutsOf(at, 'focus'))
          if (!faults.has(fault.replace('focus', 'edge'))) faults.add(fault);
    element.blur();
  }
  return [...faults];
}
