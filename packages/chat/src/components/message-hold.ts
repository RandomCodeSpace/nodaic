// A long press on a message opens its actions as a menu. One set of listeners is for all messages of a page.

const wait = 500;
const pages = new WeakSet<Document>();
let held: HTMLElement | null = null;
/** The part of the list that the message is in. It must not cut the menu. */
let part: Element | null = null;
/** Where the message stood when its menu opened, and where the finger was. */
let heldTop = 0;
let fingerTop = 0;
/** The finger that opened the menu is still down. Its click is not for a button that came below it. */
let fresh = false;

/** The space between the menu and the edge of the view: at the sides, and above and below. */
const side = 16;
const edge = 8;

function menuOf(message: HTMLElement): HTMLElement | null {
  return message.querySelector<HTMLElement>('.nd-message-actions');
}

function release(): void {
  if (!held) return;
  held.removeAttribute('data-nd-held');
  part?.removeAttribute('data-nd-holds');
  const menu = menuOf(held);
  for (const name of ['translate', '--nd-held-wide', '--nd-held-high']) menu?.style.removeProperty(name);
  held = null;
  part = null;
  fresh = false;
}

function hasSelection(): boolean {
  return document.getSelection()?.isCollapsed === false;
}

/** What a person sees of the conversation. The keyboard of a phone makes only the visual part of the window smaller. */
function viewOf(message: HTMLElement): Record<'left' | 'right' | 'top' | 'bottom', number> {
  const box = message.closest('.nd-conversation-view')?.getBoundingClientRect();
  const { clientWidth, clientHeight } = document.documentElement;
  const {
    offsetLeft = 0,
    offsetTop = 0,
    width = clientWidth,
    height = clientHeight,
  } = window.visualViewport ?? {};
  return {
    left: Math.max(box?.left ?? 0, offsetLeft) + side,
    right: Math.min(box?.right ?? Infinity, offsetLeft + width) - side,
    top: Math.max(box?.top ?? 0, offsetTop) + edge,
    bottom: Math.min(box?.bottom ?? Infinity, offsetTop + height) - edge,
  };
}

/**
 * Puts the menu below the message, or above it if there is no room, or at the finger if the message is higher than the view.
 * CSS gives the place at the message. Only what is missing to the view is a movement, so the menu goes with its message.
 */
function place(message: HTMLElement): void {
  const menu = menuOf(message);
  if (!menu) return;
  const view = viewOf(message);
  menu.style.removeProperty('translate');
  menu.style.setProperty('--nd-held-wide', `${String(view.right - view.left)}px`);
  menu.style.setProperty('--nd-held-high', `${String(view.bottom - view.top)}px`);
  message.setAttribute('data-nd-held', 'below');
  let box = menu.getBoundingClientRect();
  let { top } = box;
  if (box.bottom > view.bottom) {
    message.setAttribute('data-nd-held', 'above');
    box = menu.getBoundingClientRect();
    ({ top } = box);
    if (top < view.top) top = fingerTop + edge;
  }
  top = Math.max(view.top, Math.min(top, view.bottom - box.height));
  const left = Math.max(view.left, Math.min(box.left, view.right - box.width));
  const [x, y] = [left - box.left, top - box.top];
  if (x !== 0 || y !== 0) menu.style.setProperty('translate', `${String(x)}px ${String(y)}px`);
}

/** Shows the actions of a message as a menu. */
function hold(message: HTMLElement, finger: number): void {
  // The user selects a word. That is stronger, and has its own actions.
  if (hasSelection()) return;
  release();
  held = message;
  fresh = true;
  heldTop = message.getBoundingClientRect().top;
  fingerTop = finger;
  part = message.closest('.nd-conversation-list > *');
  if (part !== message) part?.setAttribute('data-nd-holds', '');
  place(message);
}

function again(): void {
  if (!held) return;
  place(held);
  heldTop = held.getBoundingClientRect().top;
}

/** A button of the held message has a menu of its own that is open. */
function hasPopup(): boolean {
  return Boolean(held && menuOf(held)?.querySelector('[aria-expanded="true"]'));
}

export function listenToHolds(): void {
  if (pages.has(document)) return;
  pages.add(document);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pressed: HTMLElement | null = null;
  let from = { x: 0, y: 0 };
  const stop = (): void => {
    clearTimeout(timer);
    pressed = null;
  };
  document.addEventListener(
    'pointerdown',
    ({ target, pointerType, clientX: x, clientY: y }) => {
      stop();
      fresh = false;
      if (!(target instanceof Element)) return;
      const actions = target.closest('.nd-message-actions');
      // The press can be in the menu of one of the buttons. It is above the page, and its button must stay until its end.
      const above = hasPopup() && target.closest('.nd-positioner, dialog, [role=dialog]');
      if (held && !above && !(actions && held.contains(actions))) release();
      if (pointerType !== 'touch' || target.closest('a, button, input, textarea, select, summary')) return;
      const message = target.closest<HTMLElement>('.nd-message[data-actions="over"]');
      if (!message || message === held) return;
      pressed = message;
      from = { x, y };
      timer = setTimeout(() => hold(message, y), wait);
    },
    { passive: true },
  );
  document.addEventListener(
    'pointermove',
    ({ clientX, clientY }) => {
      if (pressed && Math.hypot(clientX - from.x, clientY - from.y) > 8) stop();
    },
    { passive: true },
  );
  document.addEventListener('pointerup', stop);
  document.addEventListener('pointercancel', stop);
  // Android has its own menu for a long press.
  document.addEventListener('contextmenu', (event) => {
    if (!pressed) return;
    if (pressed !== held) hold(pressed, from.y);
    if (held) event.preventDefault();
  });
  document.addEventListener('selectionchange', () => {
    if (held && hasSelection()) release();
  });
  // An action ran. The listeners of React are below the document, so they came first.
  document.addEventListener('click', ({ target }) => {
    if (!held || !(target instanceof Element)) return;
    const button = target.closest('.nd-message-actions :is(button, a)');
    if (!button || !held.contains(button)) {
      // An item in the menu of a button ran, and this menu is closed now.
      if (!menuOf(held)?.contains(target) && !hasPopup()) release();
      return;
    }
    // A button with a menu of its own needs the actions for longer, and one that is off does nothing.
    if (!button.matches('[aria-haspopup], [aria-disabled="true"]')) release();
  });
  document.addEventListener(
    'click',
    (event) => {
      if (!held || !fresh || event.detail === 0) return;
      fresh = false;
      event.preventDefault();
      event.stopPropagation();
    },
    { capture: true },
  );
  document.addEventListener('keydown', ({ key }) => {
    if (key === 'Escape') release();
  });
  // The keyboard of the phone opens or closes, or the person turns the phone.
  window.addEventListener('resize', again);
  window.visualViewport?.addEventListener('resize', again);
  document.addEventListener(
    'scroll',
    () => {
      // The end of the list also moves by some pixels when the menu opens.
      if (!held) return;
      if (Math.abs(held.getBoundingClientRect().top - heldTop) > 16) release();
    },
    { capture: true, passive: true },
  );
}
