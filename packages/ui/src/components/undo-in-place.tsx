'use client';

import { useEffect, useRef, type ReactElement } from 'react';
import { announce } from './announce.ts';
import { Button } from './button.tsx';
import { lastInput, watchInput } from './last-input.ts';
import { useFocusInPlace } from './question.tsx';
import { useWords } from './words.tsx';

/** What an item says that a person took out of a list. `RowsControl.leave` is the same for `Rows`. */
export interface ItemGone {
  /** What happened, for example "Removed, 1.7 GB are free again". */
  text: string;
  /** Without it, the item has a tick. */
  icon?: ReactElement | undefined;
  /** The person wants it back. */
  onUndo: () => void;
  /** Nobody needs "Undo" now: 8 seconds passed, and the pointer and the keyboard are not at it. */
  onEnd?: (() => void) | undefined;
}

/** So long a person can take it back, in milliseconds. */
const least = 8000;

export function UndoInPlace({ gone }: { gone: ItemGone }): ReactElement {
  const words = useWords();
  const button = useRef<HTMLButtonElement>(null);
  useFocusInPlace(button, '.nd-list-item');
  const latest = useRef(gone);
  useEffect(() => {
    latest.current = gone;
  });
  useEffect(() => {
    const own = button.current;
    const list = own?.closest('.nd-list');
    if (!own || !list) return undefined;
    watchInput();
    // With the focus, a screen reader says the button, and its name has the words.
    if (document.activeElement !== own) announce(own, own.getAttribute('aria-label') ?? '');
    // A finger leaves the state of the pointer on what it touched.
    let over = matchMedia('(hover: hover)').matches && list.matches(':hover');
    let late = false;
    let ended = false;
    const look = (): void => {
      if (ended || !late || over || (lastInput.byKey && document.activeElement === own)) return;
      ended = true;
      latest.current.onEnd?.();
    };
    const timer = setTimeout(() => {
      late = true;
      look();
    }, least);
    const enter = (): void => {
      over = true;
    };
    const leave = (): void => {
      over = false;
      look();
    };
    // The next element gets the focus after this event.
    const blur = (): void => queueMicrotask(look);
    list.addEventListener('pointerenter', enter);
    list.addEventListener('pointerleave', leave);
    own.addEventListener('blur', blur);
    return () => {
      ended = true;
      clearTimeout(timer);
      list.removeEventListener('pointerenter', enter);
      list.removeEventListener('pointerleave', leave);
      own.removeEventListener('blur', blur);
    };
  }, []);
  return (
    <Button ref={button} size="small" aria-label={`${words.undo}: ${gone.text}`} onClick={gone.onUndo}>
      {words.undo}
    </Button>
  );
}
