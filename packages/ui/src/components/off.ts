/** On each part that waits behind a window: `behind.ts`. No style asks for it, so no element of the page gets a new style. */
export const behindAttribute = 'data-nd-behind';

/** On a closed part whose content CSS leaves out, for the same reason. */
const closedAttribute = 'data-nd-closed';

/** Nobody can use the element now: it waits behind a window, or it is in a closed part. */
export function isOff(element: Element): boolean {
  return element.closest(`[inert], [${behindAttribute}], [${closedAttribute}]`) !== null;
}

export function isBehind(target: EventTarget | null): target is HTMLElement | SVGElement {
  return target instanceof Element && target.closest(`[${behindAttribute}]`) !== null;
}

/** `content-visibility: hidden` takes the content of a closed or covered part out of the keyboard, the screen reader and the drawing. */
export const canLeaveOut = (): boolean =>
  typeof CSS !== 'undefined' && CSS.supports('content-visibility', 'hidden');
