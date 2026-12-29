// A long press on a message opens its actions as a menu. One set of listeners is for all messages of a page.

const wait = 500;
const pages = new WeakSet<Document>();
let held: HTMLElement | null = null;
/** Where the message stood when its menu opened. */
let heldTop = 0;

function release(): void {
  held?.removeAttribute('data-nd-held');
  held = null;
}

function hasSelection(): boolean {
  return document.getSelection()?.isCollapsed === false;
}

/** Shows the actions below the message, or above it if there is no room. */
function hold(message: HTMLElement): void {
  // The user selects a word. That is stronger, and has its own actions.
  if (hasSelection()) return;
  release();
  held = message;
  message.setAttribute('data-nd-held', 'below');
  const menu = message.querySelector('.nd-message-actions')?.getBoundingClientRect();
  const dock = document.querySelector('.nd-conversation-dock')?.getBoundingClientRect().top;
  const view = message.closest('.nd-conversation-view')?.getBoundingClientRect();
  const end = Math.min(dock ?? Infinity, view?.bottom ?? Infinity, window.innerHeight);
  const start = Math.max(view?.top ?? 0, 0);
  const { top } = message.getBoundingClientRect();
  heldTop = top;
  if (menu && menu.bottom > end && top - menu.height > start) message.setAttribute('data-nd-held', 'above');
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
      if (!(target instanceof Element)) return;
      const actions = target.closest('.nd-message-actions');
      if (held && !(actions && held.contains(actions))) release();
      if (pointerType !== 'touch' || target.closest('a, button, input, textarea, select, summary')) return;
      const message = target.closest<HTMLElement>('.nd-message[data-actions="over"]');
      if (!message || message === held) return;
      pressed = message;
      from = { x, y };
      timer = setTimeout(() => hold(message), wait);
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
    if (pressed !== held) hold(pressed);
    if (held) event.preventDefault();
  });
  document.addEventListener('selectionchange', () => {
    if (held && hasSelection()) release();
  });
  // An action ran. The listeners of React are below the document, so they came first.
  document.addEventListener('click', ({ target }) => {
    const button = target instanceof Element ? target.closest('.nd-message-actions button') : null;
    // A button with a menu of its own needs the actions for longer.
    if (button && held?.contains(button) && !button.hasAttribute('aria-haspopup')) release();
  });
  document.addEventListener('keydown', ({ key }) => {
    if (key === 'Escape') release();
  });
  document.addEventListener(
    'scroll',
    () => {
      // The end of the list also moves by some pixels when the menu opens.
      if (held && Math.abs(held.getBoundingClientRect().top - heldTop) > 16) release();
    },
    { capture: true, passive: true },
  );
}
