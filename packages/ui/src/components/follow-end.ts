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

/** After a wish to go up, the list does not follow for so long, in milliseconds. */
const pause = 200;

/** Does this turn of the wheel, or this key, go up? */
export function goesUp({
  deltaY = 0,
  key,
  shiftKey,
  ctrlKey,
}: {
  deltaY?: number;
  key?: string;
  shiftKey: boolean;
  ctrlKey: boolean;
}): boolean {
  if (key === undefined) return !ctrlKey && deltaY < 0;
  return key === 'ArrowUp' || key === 'PageUp' || key === 'Home' || (key === ' ' && shiftKey);
}

export interface Rise {
  /** The list waits. It does not follow, and it still says that it is at its end. */
  waits: () => boolean;
  start: () => void;
  stop: () => void;
  /** Did the reader make the first complete step? Then the waiting ends. The browser can move the box before its event. */
  came: () => boolean;
}

/**
 * The reader wants to go up from the end. A browser can start with a step of less than a pixel, and a write of the place in
 * this moment stops its scroll. So the list waits for the first complete step. If nothing moved, for example because a box in
 * a message took the wheel, `again` follows the end again.
 */
export function riseFrom(view: HTMLElement, lastTop: () => number, again: () => void): Rise {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = (): void => {
    clearTimeout(timer);
    timer = undefined;
  };
  const came = (): boolean => {
    if (timer === undefined || view.scrollTop >= lastTop() || toGo(view) < exact) return false;
    stop();
    return true;
  };
  return {
    waits: () => timer !== undefined,
    stop,
    came,
    start: () => {
      stop();
      timer = setTimeout(() => {
        if (came()) return;
        timer = undefined;
        again();
      }, pause);
    },
  };
}
