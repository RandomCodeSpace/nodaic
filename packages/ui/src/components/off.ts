/** On each part that waits behind a window: `behind.ts`. No style asks for it, so no element of the page gets a new style. */
export const behindAttribute = 'data-nd-behind';

/** Nobody can use the element now: it waits behind a window, or it is in a closed part. */
export function isOff(element: Element): boolean {
  return element.closest(`[inert], [${behindAttribute}]`) !== null;
}

export function isBehind(target: EventTarget | null): target is HTMLElement | SVGElement {
  return target instanceof Element && target.closest(`[${behindAttribute}]`) !== null;
}
