// One set of listeners for all tooltips of a page. A control has only an attribute and one entry here, because a long
// list can have thousands of them.

/** What opened it: the pointer over the control, the focus, or a press. */
export type Opener = 'pointer' | 'focus' | 'press';

export interface Tip {
  /** The time in milliseconds before it opens. */
  delay: number;
  /** A press opens it too. */
  press: boolean;
  /** It opens only while the text of the control is cut. */
  cut: boolean;
  /** Shows the tooltip at this element, or closes it with null. */
  show: (element: Element | null, by: Opener) => void;
}

/** The attribute of a control with a tooltip. Its value is the name of the entry. */
export const tipAttribute = 'data-nd-tip';

const tips = new Map<string, Tip>();
const pages = new WeakSet<Document>();

/** What is open, and how: the focus or the pointer holds it. */
let open: { tip: Tip; element: Element; by: Opener } | null = null;
let waiting: ReturnType<typeof setTimeout> | undefined;
let over: Element | null = null;
/** After a press, a control opens nothing until the pointer leaves it. */
let pressed: Element | null = null;
let closed = -Infinity;
/** The pointer is on the place of the open tooltip. */
let inside = false;
/** The place of the last press or turn of the wheel. A page that moves below a still pointer opens nothing. */
let still: { x: number; y: number } | null = null;
let lastInput = -Infinity;
let moving = false;

export function addTip(name: string, tip: Tip): () => void {
  tips.set(name, tip);
  if (!pages.has(document)) listen(document);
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

function isCut(element: Element): boolean {
  return [element, ...element.querySelectorAll('*')].some(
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
  if (tip.cut && !isCut(element)) {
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

function wait(time: number, then: () => void): void {
  clearTimeout(waiting);
  waiting = setTimeout(then, time);
}

/** Is this point on the open tooltip? A plain tooltip takes no press, so the pointer has a different target there. */
function onTip(page: Document, { clientX, clientY }: MouseEvent): boolean {
  const box = open?.by === 'pointer' ? page.querySelector('.nd-tooltip')?.getBoundingClientRect() : undefined;
  return (
    box !== undefined &&
    clientX >= box.left &&
    clientX <= box.right &&
    clientY >= box.top &&
    clientY <= box.bottom
  );
}

function enter(target: EventTarget | null): void {
  // The pointer can go to the tooltip, for example to select its text.
  if (target instanceof Element && target.closest('.nd-tooltip')) {
    clearTimeout(waiting);
    return;
  }
  const control = controlOf(target);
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
  lastInput = performance.now();
  still = { x: event.clientX, y: event.clientY };
  over = null;
  close(true);
}

function listen(page: Document): void {
  pages.add(page);
  const on = <Type extends keyof DocumentEventMap>(
    type: Type,
    run: (event: DocumentEventMap[Type]) => void,
  ): void => page.addEventListener(type, run, { capture: true, passive: true });

  on('pointerover', (event) => {
    if (event.pointerType === 'touch') return;
    if (still && still.x === event.clientX && still.y === event.clientY) over = null;
    else {
      still = null;
      inside = onTip(page, event);
      if (inside) clearTimeout(waiting);
      else enter(event.target);
    }
  });
  on('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    if (inside && !onTip(page, event)) {
      inside = false;
      // As if the pointer left the control now
      over = open?.element ?? null;
      enter(event.target);
    }
    if (!still) return;
    if (still.x === event.clientX && still.y === event.clientY) return;
    still = null;
    enter(event.target);
  });
  on('pointerout', (event) => {
    if (event.relatedTarget === null && event.pointerType !== 'touch') enter(null);
  });

  // It is on the window, so it comes before a dialog. A person who opened the tooltip closes only the tooltip.
  page.defaultView?.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || !open) return;
      if (open.by === 'press') {
        event.preventDefault();
        event.stopPropagation();
      }
      close(true);
    },
    true,
  );

  let wasOpen: Element | undefined;
  on('pointerdown', (event) => {
    // A press on a control whose tooltip the pointer or the focus opened keeps it open.
    wasOpen = open?.by === 'press' ? open.element : undefined;
    pressed = controlOf(event.target);
    if (!(event.target instanceof Element && event.target.closest('.nd-tooltip'))) stop(event);
  });
  on('wheel', stop);
  on('scroll', (event) => {
    if (open && event.target instanceof Node && event.target.contains(open.element)) close();
  });
  on('click', (event) => {
    const control = controlOf(event.target);
    // In a button or a link, the press belongs to that.
    if (!control || control === wasOpen || control.parentElement?.closest('button, a, summary')) return;
    if (tipOf(control)?.press) show(control, 'press');
  });

  on('keydown', (event) => {
    lastInput = performance.now();
    // These keys move the focus. A different one can close or hide a part that gives the focus back.
    moving = !event.ctrlKey && !event.metaKey && /^(?:Tab|Arrow.+|Home|End|Page.+|F6)$/.test(event.key);
    setTimeout(() => {
      moving = false;
    });
  });
  on('focusin', (event) => {
    const { target } = event;
    if (
      !(target instanceof Element) ||
      !target.hasAttribute(tipAttribute) ||
      !target.matches(':focus-visible')
    )
      return;
    // A screen reader moves the focus without a key in the page. Code does it directly after a press or a key.
    if (!moving && performance.now() - lastInput < 1000) return;
    clearTimeout(waiting);
    show(target, 'focus');
  });
  on('focusout', (event) => {
    if (open && open.by !== 'pointer' && event.target === open.element) close();
  });
}
