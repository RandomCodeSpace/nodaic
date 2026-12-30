// A long press on a message opens its actions as a menu. One set of listeners is for all messages of a page.

import { areaAttribute, guardPress, watchPresses } from '@nodaic/ui/internal';

const wait = 500;
const pages = new WeakSet<Document>();
let held: HTMLElement | null = null;
/** The part of the list that the message is in. It must not cut the menu. */
let part: Element | null = null;
/** Where the message stood when its menu opened, and where the finger was. */
let heldTop = 0;
let fingerTop = 0;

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
  // The finger comes up over a link, a picture or a button of the menu, and this is no press of it.
  guardPress(true);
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

/** A long press here is for something else: the text of a field, the buttons of the menu, or a menu of the application. */
function keepsHold(target: Element): boolean {
  const field = 'input:not([type=checkbox], [type=radio]), textarea, select, [contenteditable]';
  const own = target.closest(`${field}, .nd-message-actions, [${areaAttribute}]`);
  return own !== null && target.closest('.nd-message')?.contains(own) === true;
}

export function listenToHolds(): void {
  if (pages.has(document)) return;
  pages.add(document);
  watchPresses(document);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pressed: HTMLElement | null = null;
  let from = { x: 0, y: 0 };
  /** The link below the finger, also outside of a message. */
  let touched: Element | null = null;
  const stop = (): void => {
    clearTimeout(timer);
    pressed = null;
    touched = null;
  };
  document.addEventListener(
    'pointerdown',
    ({ target, pointerType, clientX: x, clientY: y }) => {
      stop();
      if (!(target instanceof Element)) return;
      const actions = target.closest('.nd-message-actions');
      // The press can be in the menu of one of the buttons. It is above the page, and its button must stay until its end.
      const above = hasPopup() && target.closest('.nd-positioner, dialog, [role=dialog]');
      if (held && !above && !(actions && held.contains(actions))) release();
      if (pointerType !== 'touch') return;
      touched = target.closest('a[href]');
      if (keepsHold(target)) return;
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
    if (pressed) {
      if (pressed !== held) hold(pressed, from.y);
      if (held) event.preventDefault();
      // Outside of such a message, the menu of the browser stays. But the finger must not press the link below this menu.
    } else if (touched && !event.defaultPrevented) guardPress(true);
  });
  // A finger that holds a link or a picture and then moves would drag it.
  document.addEventListener('dragstart', (event) => {
    if (pressed) event.preventDefault();
  });
  document.addEventListener('selectionchange', () => {
    if (held && hasSelection()) release();
  });
  // An action ran. The listeners of React are below the document, so they came first.
  document.addEventListener('click', (event) => {
    if (!held) return;
    // The path is from the start of the press. After a copy, the pressed icon is not in the page any more.
    const path = event.composedPath().filter((one) => one instanceof Element);
    const menu = menuOf(held);
    if (!menu || !path.includes(menu)) {
      // An item in the menu of a button ran, and this menu is closed now.
      if (!hasPopup()) release();
      return;
    }
    const button = path.find((one) => one.matches('button, a'));
    // A button with a menu of its own needs the actions for longer, and one that is off does nothing.
    if (button && !button.matches('[aria-haspopup], [aria-disabled="true"]')) release();
  });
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
