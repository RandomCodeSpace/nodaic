import { beforeFirst, liveRegion } from './live-region.ts';

const regionFor = liveRegion('nd-hidden nd');
let timer: ReturnType<typeof setTimeout> | undefined;

/**
 * Tells a screen reader the result of a control, for example "Copied". All controls have one region, and it comes with the
 * first press: a long conversation has a copy button at each answer and at each block of code.
 */
export function announce(control: Element, text: string): void {
  if (!control.isConnected) return;
  const { region, fresh } = regionFor(control);
  clearTimeout(timer);
  const say = (): void => {
    // A new element, so that a screen reader says the same text a second time too.
    const words = document.createElement('span');
    words.textContent = text;
    region.replaceChildren(words);
    timer = setTimeout(() => region.replaceChildren(), 2000);
  };
  if (fresh) timer = setTimeout(say, beforeFirst);
  else say();
}
