'use client';

import {
  cx,
  followKeyboard,
  moveBeside,
  onPage,
  onPageAll,
  nothingHasFocus,
  roomBeside,
  tabStops,
  useJoinedRef,
  useLayoutEffect,
  withRef,
} from '@nodaic/ui/internal';
import { Button, CopyButton, usePortalContainer, type NativeProps } from '@nodaic/ui';
import { useEffect, useRef, useState, type ForwardedRef, type ReactElement, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useChatWords } from './words.tsx';

export interface SelectedText {
  text: string;
  /** The place in the page. */
  range: Range;
  /** The message with the text, or null if the text goes over more than one. */
  message: Element | null;
}

export interface SelectionAction {
  label: string;
  icon?: ReactElement;
  onSelect: (selected: SelectedText) => void;
}

export interface SelectionBarProps extends Omit<
  NativeProps<'div'>,
  'children' | 'role' | 'aria-label' | 'onSelect'
> {
  /** The bar is only for a text in this element, for example the `scrollRef` of a `Conversation`. */
  within: RefObject<HTMLElement | null>;
  actions: readonly SelectionAction[];
  /** A button that copies the text. */
  copy?: boolean;
}

interface Open extends SelectedText {
  touch: boolean;
}

/** The time in milliseconds that the selection must rest. A finger moves its two marks for some time. */
const rest = 200;

/** The button to the end stands at the foot of the box. A finger needs this room for it, in pixels. */
const foot = 52;
/** The two handles of a phone hang at the lines of the start and the end of the selection, one on some phones above it. */
const handle = { above: 16, below: 28 };

/** Above and below the bar, the same as in `moveBeside` */
const space = 6;

const isSame = (one: Range, other: Range): boolean =>
  one.compareBoundaryPoints(Range.START_TO_START, other) === 0 &&
  one.compareBoundaryPoints(Range.END_TO_END, other) === 0;

/** Moves the bar to a place where a finger needs nothing else. */
function moveForFinger(box: HTMLElement, view: DOMRect, free: number, range: Range): void {
  const lines = [...range.getClientRects()].filter(({ height }) => height > 0);
  const handles = [lines[0], lines.at(-1)]
    .filter((line) => line !== undefined)
    .map(({ top, bottom }) => ({ top: top - handle.above, bottom: bottom + handle.below }));
  const start = Math.max(view.top, 0);
  const height = box.offsetHeight + 2 * space;
  // The menu of a phone is above or below the text, and nobody knows where. So the two edges of the box come first, and then
  // the places beside the handles.
  const tops = [
    free - height,
    start,
    ...handles.map(({ top }) => top - height),
    ...handles.map(({ bottom }) => bottom),
  ].filter((top) => top >= start && top + height <= free);
  const top =
    tops.find((each) => handles.every((one) => each + height <= one.top || each >= one.bottom)) ??
    tops[0] ??
    start;
  moveBeside(box, new DOMRect(view.left, top, view.width, 0), 'bottom', 'center', view);
}

function read(within: HTMLElement | null, touch: boolean): Open | null {
  const selection = document.getSelection();
  if (!within || !selection || selection.isCollapsed || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0).cloneRange();
  const text = selection.toString();
  if (text.trim() === '' || !within.contains(range.commonAncestorContainer)) return null;
  const node = range.commonAncestorContainer;
  const element = node instanceof Element ? node : node.parentElement;
  return { text, range, message: element?.closest('.nd-message') ?? null, touch };
}

/** Moves the focus. Some browsers take the selection away then, so it comes back. */
function focusAndKeep(element: HTMLElement, range: Range): void {
  element.focus({ preventScroll: true });
  const selection = document.getSelection();
  if (selection?.isCollapsed !== false && range.startContainer.isConnected) {
    selection?.removeAllRanges();
    selection?.addRange(range.cloneRange());
  }
}

/** The first control in the page behind the selected text. */
function stopBehind(range: Range, bar: HTMLElement): HTMLElement | undefined {
  const end = range.cloneRange();
  end.collapse(false);
  return tabStops(document, (element) => !bar.contains(element) && end.comparePoint(element, 0) > 0)[0];
}

/**
 * The keys while the bar is open. The bar is at the end of the page, so Tab brings the focus to it and back. Escape
 * closes only the bar: the page gets the next one.
 */
function listenToKeys(
  bar: HTMLElement,
  within: HTMLElement | null,
  range: Range,
  close: () => void,
): () => void {
  /** What had the focus before the bar. */
  let before: HTMLElement | null = null;
  /** After the user left the bar, Tab goes through the page as always. */
  let left = false;
  const buttons = (): HTMLElement[] => tabStops(bar, () => true);

  const tab = (event: KeyboardEvent): void => {
    const active = document.activeElement;
    let next: HTMLElement | undefined;
    if (active && bar.contains(active)) {
      const all = buttons();
      const now = all.findIndex((button) => button === active);
      next = all[now + (event.shiftKey ? -1 : 1)];
      if (!next) {
        left = true;
        next = event.shiftKey ? (before ?? undefined) : stopBehind(range, bar);
        // Behind the last control of the page, the browser goes on by itself.
        if (!next && !event.shiftKey) return;
        if (!next && active instanceof HTMLElement) active.blur();
      }
    } else if (!event.shiftKey && !left && (nothingHasFocus() || within?.contains(active))) {
      [next] = buttons();
      if (!next) return;
      before = active instanceof HTMLElement && active !== document.body ? active : null;
    } else return;
    event.preventDefault();
    event.stopPropagation();
    if (next) focusAndKeep(next, range);
  };
  const key = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Tab') tab(event);
    if (event.key !== 'Escape') return;
    // A window or a menu above the text closes first.
    const popup = document.activeElement?.closest('[data-nd-popup]');
    if (popup && !popup.contains(within) && !bar.contains(document.activeElement)) return;
    event.preventDefault();
    event.stopPropagation();
    close();
  };
  const enter = (): void => {
    left = false;
  };
  window.addEventListener('keydown', key, true);
  bar.addEventListener('focusin', enter);
  return () => {
    window.removeEventListener('keydown', key, true);
    bar.removeEventListener('focusin', enter);
    if (!bar.contains(document.activeElement)) return;
    // The bar goes away with the focus in it. An action that moves the focus itself is stronger.
    const back = before;
    queueMicrotask(() => {
      if (back && nothingHasFocus()) focusAndKeep(back, range);
    });
  };
}

/**
 * A small bar at a text that the user selected, for example with "Quote". The text stays selected, also with a finger.
 */
export const SelectionBar = withRef(function SelectionBar(
  { within, actions, copy = false, className, ...props }: SelectionBarProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement | null {
  const words = useChatWords();
  const container = usePortalContainer();
  const [open, setOpen] = useState<Open | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(bar, ref);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let touch = false;
    let pulls = false;
    let shown: Range | undefined;
    const look = (): void => {
      const next = read(within.current, touch);
      shown = next?.range;
      setOpen(next);
    };
    const change = (): void => {
      clearTimeout(timer);
      // Each letter in a field comes here too, so this must cost nothing.
      if (document.getSelection()?.isCollapsed !== false) setOpen(null);
      else if (!pulls) {
        // A finger pulls a handle, and it can come below the bar.
        const range = document.getSelection()?.getRangeAt(0);
        if (touch && shown && range && !isSame(shown, range)) setOpen(null);
        timer = setTimeout(look, rest);
      }
    };
    const down = (event: PointerEvent): void => {
      if (event.target instanceof Node && bar.current?.contains(event.target)) return;
      touch = event.pointerType !== 'mouse';
      pulls = !touch;
      if (pulls) setOpen(null);
    };
    const up = (): void => {
      if (!pulls) return;
      pulls = false;
      clearTimeout(timer);
      // The browser takes away the old selection after this event.
      timer = setTimeout(look, 0);
    };
    const ends = [
      onPage('selectionchange', change),
      onPage('pointerdown', down, 'end'),
      onPage('pointerup', up, 'end'),
    ];
    return () => {
      clearTimeout(timer);
      for (const end of ends) end();
    };
  }, [within]);

  if (!open) return null;
  return createPortal(
    <Place selected={open} within={within} bar={bar} onClose={() => setOpen(null)}>
      <div
        {...props}
        ref={joined}
        role="toolbar"
        aria-label={words.selectionActions}
        tabIndex={-1}
        className={cx('nd-popup nd-selection-bar', className)}
        // The text must stay selected.
        onMouseDown={(event) => {
          event.preventDefault();
        }}
      >
        {actions.map(({ label, icon, onSelect }) => (
          <Button
            key={label}
            variant="quiet"
            size="small"
            onClick={() => {
              onSelect({ text: open.text, range: open.range, message: open.message });
              setOpen(null);
            }}
          >
            {icon}
            {label}
          </Button>
        ))}
        {copy ? (
          <CopyButton text={open.text} label={words.copy} variant="quiet" size="small" showLabel />
        ) : null}
      </div>
    </Place>,
    container ?? document.body,
  );
});

function Place({
  selected: { range, touch },
  within,
  bar,
  onClose,
  children,
}: {
  selected: Open;
  within: RefObject<HTMLElement | null>;
  bar: RefObject<HTMLElement | null>;
  onClose: () => void;
  children: ReactElement;
}): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useLayoutEffect(() => {
    close.current = onClose;
  });
  // It is here and not in the bar, because here the bar is still in the page at the end.
  useLayoutEffect(
    () => (bar.current ? listenToKeys(bar.current, within.current, range, () => close.current()) : undefined),
    [bar, range, within],
  );
  useLayoutEffect(() => {
    /** Where the keyboard of a phone starts. */
    let keyboard = Infinity;
    const update = (): void => {
      if (!box.current || !within.current) return;
      const { left, right, top, bottom, width } = range.getBoundingClientRect();
      const view = within.current.getBoundingClientRect();
      // Only the part of the selection that the reader sees counts.
      const start = Math.max(top, view.top);
      const end = Math.min(bottom, view.bottom);
      box.current.toggleAttribute('data-away', end <= start || right <= view.left || left >= view.right);
      if (touch) {
        const free = Math.min(view.bottom - foot, document.documentElement.clientHeight, keyboard);
        moveForFinger(box.current, view, free, range);
        return;
      }
      const from = new DOMRect(left, start, width, Math.max(end - start, 0));
      const height = box.current.offsetHeight + 2 * space;
      const last = Math.min(view.bottom, document.documentElement.clientHeight);
      // Above the box, an application often has a bar of its own.
      const side =
        start - Math.max(view.top, 0) < height && last - end >= height
          ? 'bottom'
          : roomBeside(from, 'top', box.current.offsetHeight).side;
      moveBeside(box.current, from, side, 'center', view);
    };
    update();
    const stop = followKeyboard((open) => {
      keyboard = open ? open.top + open.height : Infinity;
      update();
    });
    const end = onPageAll(['scroll', 'resize'], update);
    return () => {
      stop();
      end();
    };
  }, [range, touch, within]);
  return (
    <div ref={box} className="nd-positioner nd-selection-place nd">
      {children}
    </div>
  );
}
