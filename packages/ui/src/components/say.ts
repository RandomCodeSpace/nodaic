import type { Name } from './closed-types.ts';
import { copyLook } from './copy-look.ts';
import { beforeFirst, liveRegion } from './live-region.ts';
import { moveBeside, roomBeside } from './place-beside.ts';

/** The bubble is in a region that stays, because a screen reader hears only a change in a region that it knows. */
const regionFor = liveRegion('nd-positioner nd-say-place nd');
/** Takes the bubble away that shows now. */
let endLast: (() => void) | null = null;

/**
 * Says a short result at a control for some seconds, for example "Nothing to do". It takes no focus and no press. The
 * bubble waits while the pointer is on it, and the next one takes its place. The result closes it earlier.
 */
export function say<Text extends string>(element: Element | null, text: Name<Text>): () => void {
  endLast?.();
  if (!element?.isConnected || !text) return () => undefined;
  const { region: place, fresh } = regionFor(element);
  copyLook(element, place);
  const bubble = document.createElement('div');
  bubble.className = 'nd-popup nd-say nd';
  bubble.textContent = text;
  const stop = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let over = false;

  const end = (): void => {
    clearTimeout(timer);
    stop.abort();
    bubble.remove();
    if (endLast === end) endLast = null;
  };
  endLast = end;

  const update = (): void => {
    // An action can take its own button away. Then the bubble stays where it is.
    if (!element.isConnected) return;
    const from = element.getBoundingClientRect();
    moveBeside(place, from, roomBeside(from, 'top', bubble.offsetHeight).side, 'center');
  };
  // It takes no press, so it also gets no event of the pointer.
  const move = ({ clientX, clientY }: PointerEvent): void => {
    const { left, right, top, bottom } = bubble.getBoundingClientRect();
    const now = clientX >= left && clientX <= right && clientY >= top && clientY <= bottom;
    if (now === over) return;
    over = now;
    clearTimeout(timer);
    if (!over) timer = setTimeout(end, 1500);
  };
  const show = (): void => {
    place.append(bubble);
    update();
    // A longer text needs more time.
    timer = setTimeout(end, Math.min(8000, 2500 + text.length * 60));
    const options = { capture: true, passive: true, signal: stop.signal };
    window.addEventListener('scroll', update, options);
    window.addEventListener('resize', update, options);
    window.addEventListener('pointermove', move, options);
  };
  if (fresh) timer = setTimeout(show, beforeFirst);
  else show();
  return end;
}
