// Shows the buttons of a `TurnLine` also while the pointer rests on the answer or on the steps above it.
//
// A rule in the CSS (`.nd-message:hover + .nd-turn`) changes one more bar for each message that the pointer crosses, also in
// each picture of a scroll. This waits until the pointer rests, so a scroll changes nothing.

/** The pointer rests on a message after so long, in milliseconds. */
const rest = 80;
/** On its way to the buttons, the pointer can be between the message and the line for so long. */
const between = 400;

const question = '.nd-message[data-from="user"]';
/** Not in the free room of the list, and not at the button for older messages. */
const isIn = (list: Element, target: Element): boolean =>
  target !== list && list.contains(target) && !target.closest('.nd-conversation-slot');

/**
 * The line that belongs to what the pointer is on: the next one in the order of the page, in any boxes of the application. A
 * question of the user ends the search.
 */
function lineOf(list: Element, target: Element): Element | null {
  const own = target.closest('.nd-turn');
  if (own) return own;
  if (!isIn(list, target) || target.closest(question)) return null;
  for (const next of list.querySelectorAll(`.nd-turn, ${question}`))
    if (target.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING)
      return next.matches('.nd-turn') ? next : null;
  return null;
}

export function showTurnTools(view: HTMLElement, list: HTMLElement): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let shown: Element | null = null;
  /** Where the pointer came last, and when. */
  let over: EventTarget | null = null;
  let since = 0;
  const show = (): void => {
    timer = undefined;
    const target = over instanceof Element ? over : null;
    const least = target && isIn(list, target) ? rest : between;
    const left = least - (performance.now() - since);
    if (left > 1) {
      timer = setTimeout(show, left);
      return;
    }
    over = null;
    const line = target && lineOf(list, target);
    if (line === shown) return;
    shown?.removeAttribute('data-nd-near');
    line?.setAttribute('data-nd-near', '');
    shown = line;
  };
  // In a scroll, it comes some times in each picture. So it does nearly nothing.
  const look = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return;
    over = event.target;
    since = event.timeStamp;
    timer ??= setTimeout(show, rest);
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
