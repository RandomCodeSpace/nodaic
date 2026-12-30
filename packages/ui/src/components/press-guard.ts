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
