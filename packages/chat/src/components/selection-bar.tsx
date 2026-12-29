'use client';

import { cx, moveBeside, roomBeside, useJoinedRef, withRef } from '@nodaic/ui/internal';
import { Button, CopyButton, usePortalContainer, type NativeProps } from '@nodaic/ui';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ForwardedRef,
  type ReactElement,
  type RefObject,
} from 'react';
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
    const look = (): void => setOpen(read(within.current, touch));
    const change = (): void => {
      clearTimeout(timer);
      // Each letter in a field comes here too, so this must cost nothing.
      if (document.getSelection()?.isCollapsed !== false) setOpen(null);
      else if (!pulls) timer = setTimeout(look, rest);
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
    const key = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(null);
    };
    document.addEventListener('selectionchange', change);
    document.addEventListener('pointerdown', down);
    document.addEventListener('pointerup', up);
    document.addEventListener('keydown', key);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('selectionchange', change);
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('keydown', key);
    };
  }, [within]);

  if (!open) return null;
  return createPortal(
    <Place selected={open} within={within}>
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
        {copy ? <CopyButton text={open.text} label={words.copy} size="small" /> : null}
      </div>
    </Place>,
    container ?? document.body,
  );
});

function Place({
  selected: { range, touch },
  within,
  children,
}: {
  selected: Open;
  within: RefObject<HTMLElement | null>;
  children: ReactElement;
}): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const update = (): void => {
      if (!box.current || !within.current) return;
      const { left, right, top, bottom, width } = range.getBoundingClientRect();
      const view = within.current.getBoundingClientRect();
      // Only the part of the selection that the reader sees counts.
      const start = Math.max(top, view.top);
      const end = Math.min(bottom, view.bottom);
      box.current.toggleAttribute('data-away', end <= start || right <= view.left || left >= view.right);
      // The menu of a phone is above the text, and the two marks of the selection are below it.
      const space = touch ? 20 : 0;
      const from = new DOMRect(left, start - space, width, Math.max(end - start, 0) + 2 * space);
      const { side } = roomBeside(from, touch ? 'bottom' : 'top', box.current.offsetHeight);
      moveBeside(box.current, from, side, 'center');
    };
    update();
    window.addEventListener('scroll', update, { capture: true, passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update, { capture: true });
      window.removeEventListener('resize', update);
    };
  }, [range, touch, within]);
  return (
    <div ref={box} className="nd-positioner nd-selection-place nd">
      {children}
    </div>
  );
}
