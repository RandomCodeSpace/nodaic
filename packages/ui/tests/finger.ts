// The area of each control for a finger. Only Chromium can act as a phone here.
import { cdp } from 'vitest/browser';

const least = 44;

/** Makes the page a phone, or a computer again. */
export async function finger(enabled: boolean): Promise<void> {
  await cdp().send('Emulation.setTouchEmulationEnabled', { enabled, maxTouchPoints: 1 });
  // The page hears it a moment later.
  while (matchMedia('(pointer: coarse)').matches !== enabled)
    await new Promise((done) => setTimeout(done, 10));
}

/** The height of the place that takes a press: the element, its label, and an area that CSS puts around it. */
function areaOf(element: Element): number {
  const label = element instanceof HTMLInputElement ? element.labels?.[0] : undefined;
  const heights: number[] = [];
  for (const part of [element, label]) {
    if (!part) continue;
    heights.push(part.getBoundingClientRect().height);
    for (const pseudo of ['::before', '::after']) {
      const style = getComputedStyle(part, pseudo);
      if (style.position === 'absolute' && style.content !== 'none')
        heights.push(parseFloat(style.height) || 0);
    }
  }
  return Math.round(Math.max(...heights));
}

const controls =
  'button, a[href], input, select, textarea, summary, [role^="menuitem"], [role="option"], [role="tab"], [role="treeitem"], [role="slider"]';

/** Controls that are too low for a finger. `free` is for the ones with a reason. */
export function small(free = '.nd-none'): string[] {
  const faults = new Set<string>();
  for (const element of document.querySelectorAll<HTMLElement>(controls)) {
    if (!element.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    if (element.closest('.nd-hidden, [inert], [aria-hidden="true"]') || element.matches(free)) continue;
    const style = getComputedStyle(element);
    // A link in a sentence has the height of its line. A part that is cut away is only for the keyboard, until it has the focus.
    if (style.display === 'inline' || style.clipPath === 'inset(50%)') continue;
    const height = areaOf(element);
    if (height > 0 && height < least)
      faults.add(
        `${element.tagName.toLowerCase()}.${element.className || String(element.getAttribute('type'))}: ${String(height)}`,
      );
  }
  return [...faults];
}
