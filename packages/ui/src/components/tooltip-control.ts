// One set of listeners for all tooltips of a page. A control has only an attribute and one entry here, because a long
// list can have thousands of them.

import { lastInput, watchInput } from './last-input.ts';
import { onPage, stopForPage } from './page-events.ts';

/** What opened it: the pointer over the control, the focus, or a press. */
export type Opener = 'pointer' | 'focus' | 'press';

export interface Tip {
  /** The time in milliseconds before it opens. */
  delay: number;
  /** A press opens it too. */
  press: boolean;
  /** It opens only while the text of the control is cut. */
  cut: boolean;
  /** Only this part of the control opens it for the pointer. It is asked one time each time the pointer comes to a control. */
  part?: ((element: Element) => TipPart) | undefined;
  /** Shows the tooltip at this element, or closes it with null. */
  show: (element: Element | null, by: Opener) => void;
}

/** The two edges of a part of a control. */
export interface TipPart {
  left: number;
  right: number;
}

/** The attribute of a control with a tooltip. Its value is the name of the entry. */
export const tipAttribute = 'data-nd-tip';

const tips = new Map<string, Tip>();
let listens = false;

/** What is open, and how: the focus or the pointer holds it. */
let open: { tip: Tip; element: Element; by: Opener } | null = null;
let waiting: ReturnType<typeof setTimeout> | undefined;
let over: Element | null = null;
/** The control below the pointer, if only a part of it has a tooltip. */
let divided: (TipPart & { control: Element }) | null = null;
/** After a press, a control opens nothing until the pointer leaves it. */
let pressed: Element | null = null;
let closed = -Infinity;
/** The pointer is on the place of the open tooltip. */
let inside = false;
/** The last press was on the words of a tooltip. */
let inTip = false;
/** The place of the last press or turn of the wheel. A page that moves below a still pointer opens nothing. */
let still: { x: number; y: number } | null = null;

export function addTip(name: string, tip: Tip): () => void {
  tips.set(name, tip);
  listen();
  return () => {
    tips.delete(name);
    if (open?.tip === tip) open = null;
  };
}

function controlOf(target: EventTarget | null): Element | null {
  return target instanceof Element ? target.closest(`[${tipAttribute}]`) : null;
}

function tipOf(element: Element | null): Tip | undefined {
  return tips.get(element?.getAttribute(tipAttribute) ?? '');
}

/** The control of the tooltip at this place. */
function controlAt({ target, clientX }: MouseEvent): Element | null {
  const control = controlOf(target);
  const part = tipOf(control)?.part;
  if (!control || !part) {
    divided = null;
    return control;
  }
  if (divided?.control !== control) divided = { ...part(control), control };
  return clientX >= divided.left && clientX <= divided.right ? control : null;
}

/** The parts of a control with a text that is cut. */
export function cutParts(element: Element): Element[] {
  return [element, ...element.querySelectorAll('*')].filter(
    // A text for a screen reader only is in a box of 1 px.
    (part) =>
      part.clientWidth > 1 &&
      part.scrollWidth > part.clientWidth + 1 &&
      getComputedStyle(part).overflowX !== 'visible',
  );
}

function show(element: Element, by: Opener): void {
  const tip = tipOf(element);
  if (!tip || open?.element === element) return;
  // The application can hide it while the tooltip waits. Safari 16.4 cannot say it.
  if ('checkVisibility' in element && !element.checkVisibility()) return;
  if (tip.cut && cutParts(element).length === 0) {
    close();
    return;
  }
  open?.tip.show(null, by);
  open = { tip, element, by };
  tip.show(element, by);
}

/** With `calm`, the next tooltip waits for its full delay. */
function close(calm = false): void {
  clearTimeout(waiting);
  inside = false;
  if (!open) return;
  open.tip.show(null, open.by);
  open = null;
  closed = calm ? -Infinity : performance.now();
}

/** Closes the open tooltip, because nobody sees its control any more. */
export const closeTip = (): void => close(true);

function wait(time: number, then: () => void): void {
  clearTimeout(waiting);
  waiting = setTimeout(then, time);
}

/** Is this point on the open tooltip? A plain tooltip takes no press, so the pointer has a different target there. */
function onTip({ clientX, clientY }: MouseEvent): boolean {
  const box =
    open?.by === 'pointer' ? document.querySelector('.nd-tooltip')?.getBoundingClientRect() : undefined;
  return (
    box !== undefined &&
    clientX >= box.left &&
    clientX <= box.right &&
    clientY >= box.top &&
    clientY <= box.bottom
  );
}

function enter(event: MouseEvent | null): void {
  const target = event?.target;
  // The pointer can go to the tooltip, for example to select its text.
  if (target instanceof Element && target.closest('.nd-tooltip')) {
    clearTimeout(waiting);
    return;
  }
  const control = event && controlAt(event);
  if (control !== pressed) pressed = null;
  if (control === over) return;
  over = control;
  if (control && control === pressed) return;
  if (control && control === open?.element) clearTimeout(waiting);
  else if (control) {
    // The next tooltip opens at once.
    const soon = open !== null || performance.now() - closed < 300;
    wait(soon ? 0 : (tipOf(control)?.delay ?? 0), () => show(control, 'pointer'));
  } else if (open && open.by !== 'pointer') clearTimeout(waiting);
  else wait(100, close);
}

function stop(event: MouseEvent): void {
  still = { x: event.clientX, y: event.clientY };
  over = null;
  // The press can change the widths.
  divided = null;
  close(true);
}

function listen(): void {
  if (listens) return;
  listens = true;
  // It must hear each event before the parts here.
  watchInput();
  onPage('pointerover', (event) => {
    if (event.pointerType === 'touch') return;
    if (still && still.x === event.clientX && still.y === event.clientY) over = null;
    else {
      still = null;
      inside = onTip(event);
      if (inside) clearTimeout(waiting);
      else enter(event);
    }
  });
  onPage('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    if (inside && !onTip(event)) {
      inside = false;
      // As if the pointer left the control now
      over = open?.element ?? null;
      enter(event);
    }
    if (!still) {
      // From one part of a control to the other, the browser tells nothing else.
      if (divided && !inside) enter(event);
      return;
    }
    if (still.x === event.clientX && still.y === event.clientY) return;
    still = null;
    enter(event);
  });
  onPage('pointerout', (event) => {
    if (event.relatedTarget === null && event.pointerType !== 'touch') enter(null);
  });

  // It comes before a dialog. Nobody asked for the tip of a normal button, so the key goes on, or a
  // person presses two times to close the dialog. A tip with `openOnPress` explains something and is a layer of its own.
  onPage(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || !open) return;
      if (open.tip.press) {
        event.preventDefault();
        stopForPage(event);
      }
      close(true);
    },
    'first',
  );

  let wasOpen: Element | undefined;
  onPage('pointerdown', (event) => {
    // A press on a control whose tooltip the pointer or the focus opened keeps it open.
    wasOpen = open?.by === 'press' ? open.element : undefined;
    pressed = controlOf(event.target);
    inTip = event.target instanceof Element && event.target.closest('.nd-tooltip') !== null;
    if (!inTip) stop(event);
    // A person selects its words, and the pointer can leave it then.
    else if (open) open.by = 'press';
  });
  onPage('wheel', stop);
  onPage('scroll', (event) => {
    if (open && event.target instanceof Node && event.target.contains(open.element)) close();
  });
  onPage('click', (event) => {
    const control = controlOf(event.target);
    // In a button or a link, the press belongs to that.
    if (!control || control === wasOpen || control.parentElement?.closest('button, a, summary')) return;
    if (tipOf(control)?.press) show(control, 'press');
  });

  onPage('focusin', (event) => {
    const { target } = event;
    if (
      !(target instanceof Element) ||
      !target.hasAttribute(tipAttribute) ||
      !target.matches(':focus-visible')
    )
      return;
    // A screen reader moves the focus without a key in the page. Code does it directly after a press or a key.
    if (!lastInput.moving && performance.now() - lastInput.time < 1000) return;
    clearTimeout(waiting);
    show(target, 'focus');
  });
  onPage('focusout', (event) => {
    // A press on its words takes the focus from the control.
    if (open && open.by !== 'pointer' && event.target === open.element && !inTip) close();
  });
}
