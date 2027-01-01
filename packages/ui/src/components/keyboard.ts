// The keyboard of a phone covers the page, and only the visual part of the window gets smaller. All parts that follow it
// share one listener. It hears nothing of typing, and of scrolling only while a keyboard is open.

export interface Keyboard {
  /** The height that the user sees. */
  height: number;
  /** Where this part starts in the window. */
  top: number;
  /** Where it starts in the page. */
  page: number;
  /** What the keyboard covers at the end of the window. */
  below: number;
}

type Follow = (keyboard: Keyboard | null) => void;

const followers = new Set<Follow>();
let now: Keyboard | null = null;
/** From the first follower on, the page always knows if a keyboard is open. */
let heard = false;
const fields = 'textarea, input, [contenteditable]';

function look(): void {
  const view = window.visualViewport;
  if (!view) return;
  const { clientHeight } = document.documentElement;
  // With two fingers, the user makes the page larger. That also shows only a part of it, but the product stays the same.
  const open = clientHeight - view.height * view.scale > 60;
  if (open ? view.scale >= 1.05 : !now) return;
  if (open !== Boolean(now)) listenToScroll(open && followers.size > 0);
  const { height, offsetTop: top, pageTop: page } = view;
  now = open ? { height, top, page, below: Math.max(0, clientHeight - top - height) } : null;
  for (const follow of followers) follow(now);
}

/** The browser moves the page below the keyboard, to show the field with the focus. */
function listenToScroll(on: boolean): void {
  const change = on ? 'addEventListener' : 'removeEventListener';
  window.visualViewport?.[change]('scroll', look);
  window[change]('scroll', look);
}

/** Runs `follow` now if a keyboard is open, after each change, and with `null` after the end. */
export function followKeyboard(follow: Follow): () => void {
  const isFirst = followers.size === 0;
  followers.add(follow);
  if (now) {
    // The page could scroll while nobody followed.
    if (isFirst) {
      listenToScroll(true);
      look();
    } else follow(now);
  } else if (!heard) {
    heard = true;
    window.visualViewport?.addEventListener('resize', look);
    // Later, the event says each change. Only a field opens a keyboard, so a look at the sizes is rare.
    if (document.activeElement?.matches(fields)) look();
  }
  return () => {
    followers.delete(follow);
    if (followers.size === 0) listenToScroll(false);
  };
}

function set(element: HTMLElement, name: string, value: number | null): void {
  if (value === null) element.style.removeProperty(name);
  else element.style.setProperty(name, `${String(Math.round(value))}px`);
}

/** A window stands on the keyboard. */
export function standOnKeyboard(popup: HTMLElement): () => void {
  return followKeyboard((keyboard) => {
    set(popup, '--nd-keyboard', keyboard && keyboard.below);
    set(popup, '--nd-room', keyboard && keyboard.height);
  });
}

/**
 * The frame of an application fills the part of the page that the user sees. A frame that is only a part of a longer page
 * stays where it is, and only its windows follow the keyboard.
 */
export function standInView(frame: HTMLElement): () => void {
  /** Where the frame starts in the page without a keyboard. */
  let start: number | null | undefined;
  const clear = (): void => {
    const stood = typeof start === 'number';
    start = undefined;
    for (const name of ['height', 'page', 'top', 'bottom']) set(frame, `--nd-seen-${name}`, null);
    frame.removeAttribute('data-keyboard');
    // Safari leaves the page where it moved it.
    if (stood && window.scrollY > 0) window.scrollTo(0, 0);
  };
  const stop = followKeyboard((keyboard) => {
    if (!keyboard) {
      clear();
      return;
    }
    if (start === undefined) {
      const { clientHeight } = document.documentElement;
      const box = frame.getBoundingClientRect();
      const place = box.top + window.scrollY;
      start = place <= clientHeight / 4 && box.height >= (clientHeight * 3) / 4 ? place : null;
    }
    set(frame, '--nd-seen-top', keyboard.top);
    set(frame, '--nd-seen-bottom', keyboard.below);
    frame.setAttribute('data-keyboard', start === null ? 'window' : 'frame');
    if (start === null) return;
    const last = frame.style.getPropertyValue('--nd-seen-height');
    set(frame, '--nd-seen-page', Math.max(0, keyboard.page - start));
    set(frame, '--nd-seen-height', keyboard.height - Math.max(0, start - keyboard.page));
    if (last === frame.style.getPropertyValue('--nd-seen-height')) return;
    // The frame is smaller now, so the field with the focus can be out of view.
    const { activeElement: active } = document;
    if (active && active !== frame && frame.contains(active) && !active.matches('main'))
      active.scrollIntoView({ block: 'nearest' });
  });
  return () => {
    stop();
    clear();
  };
}
