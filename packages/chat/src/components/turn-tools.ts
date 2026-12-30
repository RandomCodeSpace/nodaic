// Shows the buttons of a `TurnLine` also while the pointer rests on the answer above it.
//
// A rule in the CSS (`.nd-message:hover + .nd-turn`) changes one more bar for each message that the pointer crosses, also in
// each picture of a scroll. This waits until the pointer rests, so a scroll changes nothing.

/** The pointer rests on a message after so long, in milliseconds. */
const rest = 80;
/** On its way to the buttons, the pointer can be between the message and the line for so long. */
const between = 400;

/** The line that belongs to what the pointer is on. */
function lineOf(target: Element): Element | null {
  const line = target.closest('.nd-turn');
  if (line) return line;
  let next = target.closest('.nd-message[data-from="assistant"]')?.nextElementSibling ?? null;
  // Steps and more answers of the same turn can be between them.
  while (next && !next.matches('.nd-turn, .nd-message[data-from="user"]')) next = next.nextElementSibling;
  return next?.matches('.nd-turn') ? next : null;
}

export function showTurnTools(view: HTMLElement): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let shown: Element | null = null;
  const show = (line: Element | null): void => {
    if (line === shown) return;
    shown?.removeAttribute('data-nd-near');
    line?.setAttribute('data-nd-near', '');
    shown = line;
  };
  const look = ({ target, pointerType }: PointerEvent): void => {
    if (pointerType === 'touch' || !(target instanceof Element)) return;
    clearTimeout(timer);
    const free = !target.closest('.nd-message, .nd-turn');
    timer = setTimeout(() => show(lineOf(target)), free ? between : rest);
  };
  const passive = { passive: true };
  view.addEventListener('pointerover', look, passive);
  view.addEventListener('pointerleave', look, passive);
  return () => {
    clearTimeout(timer);
    view.removeEventListener('pointerover', look);
    view.removeEventListener('pointerleave', look);
  };
}
