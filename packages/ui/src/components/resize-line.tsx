'use client';

import {
  useEffect,
  useRef,
  type ForwardedRef,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactElement,
} from 'react';
import { isRtl } from './direction.ts';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { useWords } from './words.tsx';

/** `live` changes the size in the drag. `line` moves only the line, and changes the size at the end. */
export type ResizeMode = 'live' | 'line';

export interface ResizeRange {
  size: number;
  min: number;
  max: number;
  /** The change of the size for one pixel. */
  scale?: number;
}

interface ResizeLineProps {
  label: string;
  /** The element that gets the size. */
  controls?: string | undefined;
  /** The side of this element where the handle is. */
  edge: 'start' | 'end' | 'top' | 'bottom';
  mode?: ResizeMode;
  /** The change for an arrow key, and with Shift. */
  steps?: readonly [number, number];
  /** What the server writes. Later, the handle itself keeps the numbers correct. */
  initial: ResizeRange;
  valueText?: string;
  className?: string;
  /** Measures the present size and its limits. */
  read: () => ResizeRange | undefined;
  /** Shows a size in the drag, without React. Without a number, it shows the size from before the drag. */
  show: (size?: number) => void;
  commit: (size: number) => void;
  /** Enter or a double press. */
  reset: (shift: boolean) => void;
  /** The elements that change the numbers when they get a different size. */
  watch?: () => readonly (Element | null)[];
  /** What the application gives to its own line. */
  own?: NativeProps<'div'> | undefined;
  outer?: ForwardedRef<HTMLDivElement>;
}

interface Drag {
  start: number;
  /** The change of the size for one pixel to the right or down. */
  scale: number;
  from: number;
  size: number;
  end: (keep: boolean) => void;
}

/** A line between two parts that the user can move. */
export function ResizeLine(props: ResizeLineProps): ReactElement {
  const { label, controls, edge, steps = [16, 64], initial, valueText, className, own, outer = null } = props;
  const words = useWords();
  const element = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(element, outer);
  const drag = useRef<Drag | null>(null);
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
    // A drag changes the number without React, and the application can refuse the new size.
    if (!props.watch && !drag.current) element.current?.setAttribute('aria-valuenow', String(initial.size));
  });
  const across = edge === 'start' || edge === 'end';

  useEffect(() => {
    const { watch } = latest.current;
    const node = element.current;
    if (!watch || !node) return undefined;
    const observer = new ResizeObserver(() => {
      const range = latest.current.read();
      if (!range || (drag.current && latest.current.mode === 'line')) return;
      node.setAttribute('aria-valuemin', String(Math.round(range.min)));
      node.setAttribute('aria-valuemax', String(Math.round(range.max)));
      node.setAttribute('aria-valuenow', String(Math.round(range.size)));
    });
    for (const part of watch()) if (part) observer.observe(part);
    return () => observer.disconnect();
  }, []);

  useEffect(() => () => drag.current?.end(false), []);

  /** The eye sees the direction of an arrow and of a drag, so it does not depend on the language. */
  function sign(node: Element): number {
    const grows = edge === 'end' || edge === 'bottom' ? 1 : -1;
    return across && isRtl(node) ? -grows : grows;
  }

  function press(event: ReactPointerEvent<HTMLDivElement>): void {
    if (event.button !== 0 || drag.current) return;
    const node = event.currentTarget;
    const range = props.read();
    if (!range) return;
    const { min, max, size: from, scale = 1 } = range;
    const { pointerId } = event;
    const place = across ? 'clientX' : 'clientY';

    const move = (at: PointerEvent): void => {
      const now = drag.current;
      if (!now || at.pointerId !== pointerId) return;
      const size = Math.max(min, Math.min(max, from + (at[place] - now.start) * now.scale));
      if (size === now.size) return;
      now.size = size;
      node.setAttribute('aria-valuenow', String(Math.round(size)));
      if (latest.current.mode === 'line')
        node.style.setProperty('--nd-shift', `${String((size - from) / now.scale)}px`);
      else latest.current.show(size);
    };
    const end = (keep: boolean): void => {
      const now = drag.current;
      if (!now) return;
      drag.current = null;
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerup', up);
      node.removeEventListener('pointercancel', stop);
      node.removeEventListener('lostpointercapture', stop);
      window.removeEventListener('keydown', key, true);
      if (node.hasPointerCapture(pointerId)) node.releasePointerCapture(pointerId);
      node.removeAttribute('data-drag');
      node.style.removeProperty('--nd-shift');
      if (keep && now.size !== from) {
        // The application can refuse the new size, and then it draws nothing.
        if (!latest.current.watch) node.setAttribute('aria-valuenow', String(Math.round(from)));
        latest.current.commit(now.size);
      } else {
        node.setAttribute('aria-valuenow', String(Math.round(from)));
        latest.current.show();
      }
    };
    const up = (): void => end(true);
    const stop = (): void => end(false);
    // The focus is not on the handle, so the key goes to a different element.
    const key = (at: globalThis.KeyboardEvent): void => {
      if (at.key !== 'Escape') return;
      at.preventDefault();
      at.stopImmediatePropagation();
      end(false);
    };

    drag.current = { start: event.nativeEvent[place], scale: sign(node) * scale, from, size: from, end };
    node.setPointerCapture(pointerId);
    node.setAttribute('data-drag', '');
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', up);
    node.addEventListener('pointercancel', stop);
    node.addEventListener('lostpointercapture', stop);
    window.addEventListener('keydown', key, true);
  }

  function pressKey(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      props.reset(event.shiftKey);
      return;
    }
    const range = props.read();
    if (!range) return;
    const step = steps[event.shiftKey ? 1 : 0] * sign(event.currentTarget);
    let next: number;
    switch (event.key) {
      case across ? 'ArrowLeft' : 'ArrowUp':
        next = range.size - step;
        break;
      case across ? 'ArrowRight' : 'ArrowDown':
        next = range.size + step;
        break;
      case 'Home':
        next = range.min;
        break;
      case 'End':
        next = range.max;
        break;
      default:
        return;
    }
    event.preventDefault();
    next = Math.max(range.min, Math.min(range.max, next));
    // At a limit, a key must not replace the size of the user, which can be outside of the limits of this window.
    if (next !== range.size) props.commit(next);
  }

  return (
    <div
      {...own}
      ref={joined}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- this separator changes the size of a part
      role="separator"
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a window splitter takes keyboard input
      tabIndex={0}
      aria-label={label}
      // Only a mouse shows it. A finger has the mark in the middle of the line.
      title={words.resizeHint}
      aria-controls={controls}
      aria-orientation={across ? 'vertical' : 'horizontal'}
      aria-valuemin={initial.min}
      aria-valuemax={initial.max}
      aria-valuenow={initial.size}
      aria-valuetext={valueText}
      className={cx('nd-handle', className)}
      data-edge={edge}
      onKeyDown={pressKey}
      onPointerDown={press}
      // The focus and the selected text stay where they are.
      onMouseDown={(event) => event.preventDefault()}
      onDoubleClick={(event) => props.reset(event.shiftKey)}
    />
  );
}
