// What the tests of the workspace share.
import { vi } from 'vitest';
import type { render } from 'vitest-browser-react';

export type Screen = Awaited<ReturnType<typeof render>>;

export const panel = (screen: Screen): HTMLElement => {
  const element = screen.container.querySelector<HTMLElement>('.nd-workspace-panel');
  if (!element) throw new Error('No panel');
  return element;
};
export const width = (screen: Screen, name: string): number =>
  Math.round(screen.container.querySelector(`.nd-workspace-${name}`)?.getBoundingClientRect().width ?? -1);
export const handle = (screen: Screen, name = 'Details'): HTMLElement => {
  const element = screen.getByRole('separator', { name }).element();
  if (!(element instanceof HTMLElement)) throw new Error('No handle');
  return element;
};
export const body = (id: string): HTMLElement => {
  const element = document.getElementById(id);
  if (!element) throw new Error('No content');
  return element;
};
/** Waits for the end of all movements. On a slow computer, a movement starts some pictures after the press. */
export async function still(): Promise<void> {
  const end = performance.now() + 5000;
  for (let calm = 0; calm < 5; calm += 1) {
    await new Promise((done) => requestAnimationFrame(done));
    if (document.getAnimations().some((animation) => animation.playState === 'running')) calm = -1;
    if (performance.now() > end) throw new Error('Something moves');
  }
}

function point(node: Element, type: string, x: number, y = 300): void {
  node.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      button: 0,
      pointerId: 1,
      clientX: x,
      clientY: y,
    }),
  );
}

/** Holds the line. A pointer that a script makes cannot be captured, so this only counts the capture. */
export function hold(node: HTMLElement): { move: (by: number) => void; end: (type?: string) => void } {
  vi.spyOn(node, 'setPointerCapture').mockImplementation(() => undefined);
  vi.spyOn(node, 'hasPointerCapture').mockReturnValue(false);
  const box = node.getBoundingClientRect();
  const across = node.getAttribute('aria-orientation') === 'vertical';
  const at = across ? box.x + box.width / 2 : box.y + box.height / 2;
  const go = (type: string, by: number): void =>
    point(node, type, across ? at + by : 300, across ? 300 : at + by);
  let last = 0;
  go('pointerdown', 0);
  return {
    move: (by) => {
      last = by;
      go('pointermove', by);
    },
    end: (type = 'pointerup') => go(type, last),
  };
}
