// After a press that opened or closed something, the rest of this press does nothing in the page. A finger that held a row or
// a message comes up over a link, and it must not press this link. There is one guard for all parts, because the first
// listener that takes such a click must also keep it from the others.

let guarded = false;
/** The click that the guard took. More than one part asks about the same event. */
let taken: Event | null = null;
const pages = new WeakSet<Document>();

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
  event.stopPropagation();
  if (event.type === 'click') {
    // A browser can send it late, but there is only one.
    guarded = false;
    taken = event;
  }
  return true;
}

/** The first listeners of the page. A second call does nothing. */
export function watchPresses(page: Document): void {
  if (pages.has(page)) return;
  pages.add(page);
  const view = page.defaultView ?? window;
  for (const type of ['pointerdown', 'keydown']) view.addEventListener(type, endGuard, { capture: true });
  for (const type of ['pointerup', 'mousedown', 'mouseup', 'click'])
    view.addEventListener(type, swallow, { capture: true });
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

const watched = new WeakSet<Document>();
/** What a person does only when they see the new state. */
const own = ['wheel', 'keydown', 'input'];

const controlOf = (target: EventTarget | null): Element | null =>
  target instanceof Element ? target.closest(controls) : null;

/** Guards all controls of the page against such a click. A second call does nothing. */
export function watchClicks(page: Document = document): void {
  if (watched.has(page)) return;
  watched.add(page);
  let last: Click | undefined;
  let timer = 0;
  const isFar = ({ clientX, clientY }: MouseEvent, { x, y, touch }: Click): boolean =>
    Math.hypot(clientX - x, clientY - y) > (touch ? nearbyTouch : nearby);
  const forget = (): void => {
    last = undefined;
    clearTimeout(timer);
    page.removeEventListener('mouseover', over, true);
    for (const type of own) page.removeEventListener(type, forget, true);
  };
  const see = (now: number): void => {
    if (!last) return;
    const under = controlOf(page.elementFromPoint(last.x, last.y));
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
  const view = page.defaultView ?? window;
  view.addEventListener(
    'click',
    (event) => {
      // A key, a screen reader or a script presses a control by its name, and not a place.
      if (event.detail === 0 || (event.clientX === 0 && event.clientY === 0)) return;
      const control = controlOf(event.target);
      if (
        last &&
        control &&
        control !== last.control &&
        !isFar(event, last) &&
        event.timeStamp - last.since < quiet &&
        // A person can press two controls that are near to each other and do not move.
        controlOf(page.elementFromPoint(last.x, last.y)) !== last.control
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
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
        page.addEventListener('mouseover', over, true);
      }
      for (const type of own) page.addEventListener(type, forget, { capture: true, passive: true });
    },
    true,
  );
}
