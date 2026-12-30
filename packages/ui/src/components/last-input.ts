// The last thing that the person did in the page. One set of listeners for all parts that ask for it.

interface LastInput {
  /** The time of the last press, key or turn of the wheel. */
  time: number;
  /** A key that moves the focus is on its way: the browser moves the focus in the same moment. */
  moving: boolean;
  /** The person went through the page with a key. A letter in a text is no such key. */
  byKey: boolean;
}

export const lastInput: Readonly<LastInput> = { time: -Infinity, moving: false, byKey: false };
const state: LastInput = lastInput;

const pages = new WeakSet<Document>();
const alone = new Set(['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock']);

function isText(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.matches('textarea, input:not([type=checkbox], [type=radio], [type=range])'))
  );
}

function press(): void {
  state.time = performance.now();
  state.byKey = false;
}

/** Starts to look at the page. It does nothing if a different part did it already. */
export function watchInput(page: Document = document): void {
  if (pages.has(page)) return;
  pages.add(page);
  const options = { capture: true, passive: true };
  page.addEventListener('pointerdown', press, options);
  page.addEventListener('wheel', press, options);
  page.addEventListener(
    'keydown',
    ({ key, target, ctrlKey, metaKey }) => {
      state.time = performance.now();
      // These keys move the focus. A different one can close or hide a part that gives the focus back.
      state.moving = !ctrlKey && !metaKey && /^(?:Tab|Arrow.+|Home|End|Page.+|F6)$/.test(key);
      setTimeout(() => {
        state.moving = false;
      });
      if (!alone.has(key))
        state.byKey = key === 'Tab' || key === 'F6' || ctrlKey || metaKey || !isText(target);
    },
    options,
  );
}

/**
 * A key brought the focus here: Tab, or a key that opens this part. It is false after a press, after a letter in a text,
 * and if the application moves the focus on its own.
 */
export function focusCameByKey(): boolean {
  return state.byKey && performance.now() - state.time < 1000;
}
