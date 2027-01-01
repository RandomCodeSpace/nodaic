'use client';

import { useEffect, useRef, type ReactElement } from 'react';
import { announce } from './announce.ts';
import { Button } from './button.tsx';
import { flash } from './flash.ts';
import { lastInput, watchInput } from './last-input.ts';
import { watchClicks } from './press-guard.ts';
import { useFocusInPlace } from './question.tsx';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useWords } from './words.tsx';

/** What an item says that a person took out of a list. `RowsControl.leave` is the same for `Rows`. */
export interface ItemGone {
  /** What happened, for example "Removed, 1.7 GB are free again". */
  text: string;
  /** Without it, an item with a mark has a tick in its place. */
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
  // A second click must not press the control that comes below the pointer.
  useEffect(() => watchClicks(), []);
  /** Where the item was on the screen when the person took it back. */
  const top = useRef<number>(undefined);
  useLayoutEffect(() => {
    const item = button.current?.closest('.nd-list-item');
    // The item can come back at a different place, also out of view. It has the focus then, from the line above.
    return () =>
      queueMicrotask(() => {
        if (top.current === undefined || !item?.isConnected) return;
        if (Math.abs(item.getBoundingClientRect().top - top.current) < 1) return;
        item.scrollIntoView({ block: 'nearest' });
        flash(item);
      });
  }, []);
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
    <Button
      ref={button}
      size="small"
      aria-label={`${words.undo}: ${gone.text}`}
      onClick={({ currentTarget }) => {
        top.current = currentTarget.closest('.nd-list-item')?.getBoundingClientRect().top;
        gone.onUndo();
      }}
    >
      {words.undo}
    </Button>
  );
}
