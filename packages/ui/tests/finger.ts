// The area of each control for a finger. Only Chromium can act as a phone here.
import { cdp } from 'vitest/browser';

const least = 44;

/** Makes the page a phone, or a computer again. */
export async function finger(enabled: boolean): Promise<void> {
  await cdp().send('Emulation.setTouchEmulationEnabled', { enabled, maxTouchPoints: 1 });
  // The page hears it a moment later.
  while (matchMedia('(pointer: coarse)').matches !== enabled)
    await new Promise((done) => setTimeout(done, 10));
  // The edge of the window must not cut the area of the first and the last control.
  document.body.style.padding = enabled ? '60px 24px' : '';
}

/**
 * The place that takes a press, as the browser sees it: the element, its label, and an area that CSS puts around it, without
 * what a parent cuts or a neighbor covers.
 */
function areaOf(element: HTMLElement): { width: number; height: number } | undefined {
  element.scrollIntoView({ block: 'center', inline: 'center' });
  const label = element instanceof HTMLInputElement ? element.labels?.[0] : undefined;
  const box = [element, label]
    .map((part) => part?.getBoundingClientRect())
    .find((part) => part && part.width > 0);
  if (!box) return undefined;
  const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
  const isIn = (left: number, top: number): boolean => {
    const at = document.elementFromPoint(left, top);
    return at !== null && (element.contains(at) || (label?.contains(at) ?? false));
  };
  // Something lies over it, for example an open menu.
  if (!isIn(x, y)) return undefined;
  const far = (stepX: number, stepY: number): number => {
    let steps = 0;
    while (steps < 60 && isIn(x + stepX * (steps + 1), y + stepY * (steps + 1))) steps += 1;
    return steps;
  };
  return { width: far(-1, 0) + far(1, 0) + 1, height: far(0, -1) + far(0, 1) + 1 };
}

const controls =
  'button, a[href], input, select, textarea, summary, [role^="menuitem"], [role="option"], [role="tab"], [role="treeitem"], [role="slider"]';

/** They need the width too. The area of a switch ends at its neighbor in a row. */
const wide = 'button, [type="checkbox"]:not(.nd-switch), [type="radio"]';

/**
 * After the next picture. A part can measure its place first, and move a button into a menu. A `Workspace` knows from the
 * first picture that it is visible, and React draws this a moment later: 4 pictures.
 */
export async function drawn(pictures = 2): Promise<void> {
  for (let turn = 0; turn < pictures; turn += 1) await new Promise(requestAnimationFrame);
}

/** Controls that are too low for a finger. `free` is for the ones with a reason. */
export function small(free = '.nd-none'): string[] {
  const faults = new Set<string>();
  for (const element of document.querySelectorAll<HTMLElement>(controls)) {
    if (!element.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    if (element.closest('.nd-hidden, [inert], [aria-hidden="true"]') || element.matches(free)) continue;
    const style = getComputedStyle(element);
    // A link in a sentence has the height of its line. A part that is cut away is only for the keyboard, until it has the focus.
    if (style.display === 'inline' || style.clipPath === 'inset(50%)') continue;
    const area = areaOf(element);
    if (area && (area.height < least || (element.matches(wide) && area.width < least)))
      faults.add(
        `${element.tagName.toLowerCase()}.${element.className || String(element.getAttribute('type'))}: ${String(area.width)} x ${String(area.height)}`,
      );
  }
  return [...faults];
}
