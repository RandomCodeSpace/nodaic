import { useEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from 'react';
import { announce } from './announce.ts';
import { lastInput, watchInput } from './last-input.ts';
import type { RowItem, RowSection } from './rows-plan.ts';
import { isBack, leftKey, LeftRow, placeOf, type Left, type RowLeave } from './rows-left.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

/** So long a person can take it back, in milliseconds. It stays longer while the pointer or a key uses the list. */
const least = 8000;

interface LeftOptions {
  lefts: readonly Left[];
  setLefts: Dispatch<SetStateAction<readonly Left[]>>;
  /** What the application gives, and the same with the rows that left. */
  given: readonly RowSection[];
  shown: readonly RowSection[];
  hasLines: (row: RowItem) => boolean;
  /** The key of the row that has the element. */
  rowOf: (element: Element) => string | undefined;
  controlOf: (key: string) => HTMLElement | null;
}

const isFree = (element: Element | null): element is null => element === null || element === document.body;

/** Takes a row out of a list, keeps its place with a button that brings it back, and gives the place free later. */
export function useRowsLeft(
  view: RefObject<HTMLElement | null>,
  { lefts, setLefts, given, shown, hasLines, rowOf, controlOf }: LeftOptions,
): {
  leave: (id: string, how: RowLeave) => boolean;
  /** The person took the row with this key back. */
  undo: (key: string) => void;
} {
  /** The row whose control gets the focus as soon as it is there. */
  const next = useRef<string>(undefined);
  useLayoutEffect(() => {
    const key = next.current;
    if (key === undefined) return;
    const { activeElement } = document;
    // The person went on somewhere else.
    if (!isFree(activeElement) && !view.current?.contains(activeElement)) next.current = undefined;
    const control = next.current === undefined ? null : controlOf(key);
    if (!control) return;
    next.current = undefined;
    control.focus({ preventScroll: true });
  });

  const latest = useRef(controlOf);
  useEffect(() => {
    latest.current = controlOf;
    if (lefts.some((left) => left.undone && isBack(given, left)))
      setLefts((all) => all.filter((left) => !left.undone || !isBack(given, left)));
  });

  useEffect(() => {
    const element = view.current;
    if (!element || lefts.length === 0) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // A finger leaves the state of the pointer on what it touched.
    let over = matchMedia('(hover: hover)').matches && element.matches(':hover');
    const look = (): void => {
      clearTimeout(timer);
      const now = performance.now();
      const focused = lastInput.byKey ? document.activeElement : null;
      const stays = ({ until, undone, inPlace }: Left): boolean =>
        now < until || (!undone && (over || (focused !== null && focused === latest.current(inPlace.id))));
      if (!lefts.every(stays)) setLefts((all) => all.filter(stays));
      const soon = Math.min(...lefts.map(({ until }) => until).filter((until) => until > now));
      if (Number.isFinite(soon)) timer = setTimeout(look, soon - now);
    };
    const enter = (): void => {
      over = true;
    };
    const leave = (): void => {
      over = false;
      look();
    };
    // The next element gets the focus after this event.
    const blur = (): void => queueMicrotask(look);
    look();
    element.addEventListener('pointerenter', enter);
    element.addEventListener('pointerleave', leave);
    element.addEventListener('focusout', blur);
    return () => {
      clearTimeout(timer);
      element.removeEventListener('pointerenter', enter);
      element.removeEventListener('pointerleave', leave);
      element.removeEventListener('focusout', blur);
    };
  }, [lefts, setLefts, view]);

  return {
    leave: (id, how) => {
      const place = placeOf(shown, id);
      const list = view.current;
      if (!place || !list) return false;
      watchInput();
      const { activeElement } = document;
      if (isFree(activeElement) || rowOf(activeElement) === id) next.current = leftKey(id);
      else announce(list, `${place.row.title}: ${how.text}`);
      const left: Left = {
        ...place,
        inPlace: new LeftRow(place.row, hasLines(place.row), how),
        until: performance.now() + least,
        undone: false,
      };
      setLefts((all) => [...all.filter((one) => one.id !== id), left]);
      return true;
    },
    undo: (key) => {
      const left = lefts.find(({ inPlace }) => inPlace.id === key);
      if (!left || left.undone) return;
      next.current = left.id;
      const undone: Left = { ...left, undone: true, until: performance.now() + least };
      setLefts((all) => all.map((one) => (one === left ? undone : one)));
      left.inPlace.leave.onUndo();
    },
  };
}
