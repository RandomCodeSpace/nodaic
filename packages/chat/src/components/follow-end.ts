// When a list follows its end, and when a scroll of the reader stops that. `Conversation` and `ConversationPages` use it.

/**
 * The list follows its end if less than this is below the window, in pixels. The browser rounds the heights, also in a page
 * with a zoom, so it is not 0.
 */
export const exact = 2;
/** Up to here, the reader sees the end, and needs no button to go there. */
export const near = 32;
/** A scroll belongs to a wheel, a finger or a key for so long, in milliseconds. */
const recent = 1000;

/** How much is below the window. */
export function toGo(view: HTMLElement, height = view.clientHeight): number {
  return view.scrollHeight - view.scrollTop - height;
}

/**
 * Does the list follow its end after this scroll?
 *
 * - `following`: it followed until now.
 * - `up`: the box went up, and the script did not do it.
 * - `height`: the height of the box when the list last followed.
 * - `input`: the last moment of a wheel, a finger, a key or a press in the list.
 */
export function followsAfter(
  view: HTMLElement,
  following: boolean,
  up: boolean,
  height: number,
  input: number,
): boolean {
  if (toGo(view) < exact) return true;
  // Only a move up stops the following. New text below the window is not a move of the reader.
  if (!following || !up) return following;
  // The browser also moves up if a row goes away, and a new one can come in the same picture. Only an input says that it was
  // a person. If the field below grew, the browser stops at the old end.
  return toGo(view, height) < (performance.now() - input < recent ? exact : near);
}

/**
 * After a wish to go up, the list does not follow for so long, in milliseconds. A browser can start with a step of less than
 * a pixel, and a write of the place in this moment stops its scroll. If nothing moved then, for example because a box in a
 * message took the wheel, the list follows again.
 */
export const pause = 200;

/** Does this turn of the wheel, or this key, go up? */
export function goesUp(event: {
  type: string;
  deltaY?: number;
  key?: string;
  shiftKey: boolean;
  ctrlKey: boolean;
}): boolean {
  if (event.type === 'wheel') return !event.ctrlKey && (event.deltaY ?? 0) < 0;
  const { key } = event;
  return key === 'ArrowUp' || key === 'PageUp' || key === 'Home' || (key === ' ' && event.shiftKey);
}
