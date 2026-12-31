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
/** The pointer rests while it stays so near to the last click, in pixels. */
const nearby = 24;
const controls =
  'button, a[href], input, select, textarea, summary, label, [role=button], [role=link], [role=checkbox], [role=switch], ' +
  '[role=radio], [role=tab], [role=option], [role^=menuitem], [role=treeitem]';

interface Click {
  control: Element;
  x: number;
  y: number;
  /** What is under the pointer now, and since when. */
  under: Element | null;
  since: number;
}

const watched = new WeakSet<Document>();

const controlOf = (target: EventTarget | null): Element | null =>
  target instanceof Element ? target.closest(controls) : null;

/** Guards all controls of the page against such a click. A second call does nothing. */
export function watchClicks(page: Document = document): void {
  if (watched.has(page)) return;
  watched.add(page);
  let last: Click | undefined;
  const isFar = ({ clientX, clientY }: MouseEvent, { x, y }: Click): boolean =>
    Math.hypot(clientX - x, clientY - y) > nearby;
  const forget = (): void => {
    last = undefined;
    page.removeEventListener('mouseover', over, true);
    page.removeEventListener('wheel', forget, true);
  };
  function over(event: MouseEvent): void {
    if (!last) return;
    if (isFar(event, last)) {
      forget();
      return;
    }
    const under = controlOf(event.target);
    if (under !== last.under) last = { ...last, under, since: event.timeStamp };
  }
  const view = page.defaultView ?? window;
  view.addEventListener(
    'click',
    (event) => {
      // A key or a script pressed the control.
      if (event.detail === 0) return;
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
      last = { control, x: event.clientX, y: event.clientY, under: control, since: event.timeStamp };
      page.addEventListener('mouseover', over, true);
      page.addEventListener('wheel', forget, { capture: true, passive: true });
    },
    true,
  );
}
