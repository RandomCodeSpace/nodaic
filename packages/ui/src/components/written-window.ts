import { useRef, type RefObject } from 'react';
import type { Handlers } from './join-handlers.ts';
import type { Leave, Part } from './popup.ts';
import { useUnsaved, type Unsaved } from './unsaved.tsx';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useWindow, type WindowState } from './window.tsx';

interface WrittenWindow extends Pick<Unsaved, 'line'> {
  state: WindowState;
  handlers: Handlers;
}

/** The state of a window that keeps the text of a person. */
export function useWrittenWindow(
  popup: RefObject<HTMLElement | null>,
  part: Part,
  unsaved: boolean | undefined,
): WrittenWindow {
  const keeps = useRef<Unsaved['keeps']>(() => false);
  const close = useRef<Leave>(() => false);
  const state = useWindow(part, (reason) => keeps.current(reason));
  const { handlers, line, keeps: next } = useUnsaved(popup, state.shown, unsaved, close);
  useLayoutEffect(() => {
    keeps.current = next;
    close.current = (reason) => state.change(false, reason);
  });
  return { state, handlers, line };
}
