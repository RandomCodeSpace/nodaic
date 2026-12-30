import { useState, type RefObject } from 'react';
import { useLayoutEffect } from './use-layout-effect.ts';

interface Screen {
  /** The width in pixels of the screen, only whole ones. */
  pixels: number;
  /** Pixels of the screen for each pixel of CSS. */
  ratio: number;
}

/** Runs `then` after each change of the pixels of the screen: a zoom, or a window that goes to a different screen. */
function followRatio(then: () => void): () => void {
  let query: MediaQueryList | undefined;
  const change = (): void => {
    query?.removeEventListener('change', change);
    query = matchMedia(`(resolution: ${String(window.devicePixelRatio)}dppx)`);
    query.addEventListener('change', change);
    then();
  };
  change();
  return () => query?.removeEventListener('change', change);
}

/** The width of an element in pixels of the screen. Without `active`, on the server and in a hidden part, it is undefined. */
export function useScreenWidth(element: RefObject<HTMLElement | null>, active: boolean): Screen | undefined {
  const [screen, setScreen] = useState<Screen>();
  useLayoutEffect(() => {
    const node = element.current;
    if (!active || !node) return undefined;
    const update = (): void => {
      const ratio = window.devicePixelRatio;
      // A width can be 299.9999 because of its fractions.
      const pixels = Math.floor(node.getBoundingClientRect().width * ratio + 0.05);
      if (pixels > 0)
        setScreen((last) => (last?.pixels === pixels && last.ratio === ratio ? last : { pixels, ratio }));
    };
    const stop = followRatio(update);
    const sizes = new ResizeObserver(update);
    sizes.observe(node);
    return () => {
      stop();
      sizes.disconnect();
    };
  }, [element, active]);
  return active ? screen : undefined;
}
