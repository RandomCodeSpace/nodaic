// After a press that opened or closed something, the rest of this press does nothing in the page. A finger that held a row or
// a message comes up over a link, and it must not press this link. There is one guard for all parts, because the first
// listener that takes such a click must also keep it from the others.

import { onPage, onPageAll, stopForAll, stopForPage } from './page-events.ts';

let guarded = false;
/** The click that the guard took. More than one part asks about the same event. */
let taken: Event | null = null;
let watched = false;

export function isGuarded(): boolean {
  return guarded;
}

/** Guards the rest of the present press, or ends this. The next press ends it too, so its click always works. */
export function guardPress(on: boolean): void {
  guarded = on;
}

function endGuard(): void {
  guarded = false;
}

/** Stops an event of a press that is guarded. */
export function swallow(event: Event): boolean {
  if (!guarded && taken !== event) return false;
  event.preventDefault();
  stopForPage(event);
  if (event.type === 'click') {
    // A browser can send it late, but there is only one.
    guarded = false;
    taken = event;
  }
  return true;
}

/** The first listeners of the page. A second call does nothing. */
export function watchPresses(): void {
  if (watched) return;
  watched = true;
  onPageAll(['pointerdown', 'keydown'], endGuard, 'first');
  onPageAll(['pointerup', 'mousedown', 'mouseup', 'click'], swallow, 'first');
}

// The second guard. A press can take its own control away, for example the last button of a row, and then a different one
// comes under the pointer that rests. A second click, of a double click or because the person saw no answer yet, must not
// press that one.

/** Longer than a double click, and than the second click of a person who saw no answer. */
const quiet = 700;
/** A mouse rests while it stays so near to the last click, in pixels: systems allow the same for a double click. */
const nearby = 5;
/** A finger does not come down on the same point again. */
const nearbyTouch = 24;
/** How often the guard looks what is at the place of the last click, and how long after this click. */
const look = 250;
const end = 5000;
const controls =
  'button, a[href], input, select, textarea, summary, label, [role=button], [role=link], [role=checkbox], [role=switch], ' +
  '[role=radio], [role=tab], [role=option], [role^=menuitem], [role=treeitem]';

interface Click {
  control: Element;
  x: number;
  y: number;
  /** A finger rests nowhere, so only the time since its press counts. */
  touch: boolean;
  /** What is at this place now, and since when. */
  under: Element | null;
  since: number;
  at: number;
}

/** WebKit does not say what pressed. */
const isTouch = (event: MouseEvent): boolean =>
  event instanceof PointerEvent && event.pointerType !== ''
    ? event.pointerType === 'touch'
    : matchMedia('(pointer: coarse)').matches;

let clicksWatched = false;
/** What a person does only when they see the new state. */
const own = ['wheel', 'keydown', 'input'] as const;

const controlOf = (target: EventTarget | null): Element | null =>
  target instanceof Element ? target.closest(controls) : null;

/** A key, a screen reader or a script presses a control by its name, and not a place. */
const hasPlace = ({ detail, clientX, clientY }: MouseEvent): boolean =>
  detail !== 0 && (clientX !== 0 || clientY !== 0);

/** Guards all controls of the page against such a click. A second call does nothing. */
export function watchClicks(): void {
  if (clicksWatched) return;
  clicksWatched = true;
  let last: Click | undefined;
  let timer = 0;
  const stops: (() => void)[] = [];
  const isFar = ({ clientX, clientY }: MouseEvent, { x, y, touch }: Click): boolean =>
    Math.hypot(clientX - x, clientY - y) > (touch ? nearbyTouch : nearby);
  const forget = (): void => {
    last = undefined;
    clearTimeout(timer);
    for (const stop of stops.splice(0)) stop();
  };
  const see = (now: number): void => {
    if (!last) return;
    const under = controlOf(document.elementFromPoint(last.x, last.y));
    if (under === last.under) return;
    // The first control that comes starts the time. One that is only drawn again in its place does not start it once more.
    const isFirst = last.under === null || last.under === last.control;
    last = { ...last, under, since: isFirst ? now : last.since };
  };
  // WebKit does not tell that the page changed under a pointer that rests, so the guard looks for a short time.
  const watch = (): void => {
    timer = window.setTimeout(() => {
      const now = performance.now();
      if (!last || now - last.at > end) {
        forget();
        return;
      }
      see(now);
      watch();
    }, look);
  };
  function over(event: MouseEvent): void {
    if (last && isFar(event, last)) forget();
    else see(event.timeStamp);
  }
  /** A control is at the place of the last click that was not there before. */
  const isNew = (event: MouseEvent): boolean => {
    const control = controlOf(event.target);
    return (
      last !== undefined &&
      control !== null &&
      control !== last.control &&
      hasPlace(event) &&
      !isFar(event, last) &&
      event.timeStamp - last.since < quiet &&
      // A person can press two controls that are near to each other and do not move.
      controlOf(document.elementFromPoint(last.x, last.y)) !== last.control
    );
  };
  /** The new control does not get the focus, and a double click is not for it. */
  const refuse = (event: MouseEvent): void => {
    if (!isNew(event)) return;
    event.preventDefault();
    if (event.type === 'dblclick') stopForAll(event);
  };
  onPage(
    'click',
    (event) => {
      if (!hasPlace(event)) return;
      const control = controlOf(event.target);
      if (isNew(event)) {
        event.preventDefault();
        stopForAll(event);
        return;
      }
      forget();
      if (!control) return;
      const at = event.timeStamp;
      const touch = isTouch(event);
      last = { control, x: event.clientX, y: event.clientY, touch, under: control, since: at, at };
      // A browser sends `mouseover` for a finger only at its next press, and that would always be too new.
      if (!touch) {
        watch();
        stops.push(onPage('mouseover', over));
      }
      stops.push(onPageAll(own, forget), onPageAll(['mousedown', 'dblclick'], refuse, 'first'));
    },
    'first',
  );
}
