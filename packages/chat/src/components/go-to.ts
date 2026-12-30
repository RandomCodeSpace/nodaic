import { flash } from '@nodaic/ui';

/** The space above a target, in pixels. */
const above = 12;

export interface GoToOptions {
  /** Where the target stands in the visible part. */
  place?: 'start' | 'center';
  /** With `false`, the target does not light up. */
  light?: boolean;
}

export interface Going {
  stop: () => void;
  /** The content has a new height, and the target keeps its place. */
  hold: () => void;
}

/** What a person does to leave a place. */
export const moves = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/**
 * Scrolls to a target and holds it for one second, because the messages around it get their real heights in the next
 * pictures. The person is stronger.
 */
export function goInto(
  scroller: HTMLElement,
  target: Element | Range,
  {
    element,
    message,
    onStop,
    place,
    light,
  }: GoToOptions & {
    /** What lights up. */
    element: Element;
    /** The message around the target. */
    message: Element;
    onStop?: () => void;
  },
): Going {
  // A turn of the wheel over the rail is a move of the reader, too.
  const around = scroller.parentElement ?? scroller;
  let frame = 0;
  let steady = 0;
  const stop = (): void => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    for (const name of moves) around.removeEventListener(name, leave, { capture: true });
    onStop?.();
  };
  // The person writes in the field below the list, and still reads the target.
  const leave = ({ target: pressed }: Event): void => {
    if (!(pressed instanceof Element && pressed.closest('[data-nd-dock]'))) stop();
  };
  const stand = (box: DOMRect): boolean => {
    const room = scroller.clientHeight - 2 * above;
    const space = place === 'center' ? Math.max((room - box.height) / 2, 0) : 0;
    const before = scroller.scrollTop;
    scroller.scrollTop += box.top - scroller.getBoundingClientRect().top - above - space;
    return Math.abs(scroller.scrollTop - before) < 1;
  };
  const step = (): void => {
    steady = stand(target.getBoundingClientRect()) ? steady + 1 : 0;
    if (steady < 2) frame = requestAnimationFrame(step);
    else if (light !== false) flash(element);
  };
  const timer = setTimeout(stop, 1000);
  for (const name of moves) around.addEventListener(name, leave, { capture: true, passive: true });
  // A part of a message that the browser did not draw has no correct place. So the message comes first.
  stand(message.getBoundingClientRect());
  frame = requestAnimationFrame(step);
  return { stop, hold: () => stand(target.getBoundingClientRect()) };
}
