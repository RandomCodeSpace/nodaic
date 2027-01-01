'use client';

import { createContext, useRef, type ReactElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { directionOf } from './direction.ts';
import { oneOf } from './one-of.ts';
import { moveTo, unmoved } from './place-beside.ts';
import { usePortalContainer } from './theme.tsx';
import { closeTip, type Opener } from './tooltip-control.ts';
import { useHidden } from './use-hidden.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

/** The time before a tooltip opens. `TooltipProvider` sets it. */
export const DelayContext = createContext(600);

export type Side = 'top' | 'bottom' | 'left' | 'right';

const opposite = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as const;
const gap = 6;
const edge = 8;

interface PopupProps {
  id: string;
  side: Side;
  text: ReactNode;
  control: Element;
  by: Opener;
  /** It has sentences: the pointer can go to it, and its words can be selected. */
  explains?: boolean;
}

export function Popup({ id, side, text, control, by, explains = false }: PopupProps): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  const container = usePortalContainer() ?? document.body;
  useHidden(closeTip);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    // The button of a row does not have the end of the row, and a tip over a switch there would be in the way.
    const from = explains ? control : (control.closest('[data-nd-bounds]') ?? control);
    place(element, from, oneOf(side, ['top', 'bottom', 'left', 'right'], 'top'));
  });
  return createPortal(
    <div
      ref={box}
      className="nd-positioner nd-tooltip-place nd"
      dir={directionOf(control)}
      data-by={by}
      data-explains={explains ? '' : undefined}
    >
      <div
        id={id}
        role="tooltip"
        className={explains ? 'nd-popup nd-tooltip nd-flow nd' : 'nd-popup nd-tooltip nd'}
      >
        {text}
      </div>
    </div>,
    container,
  );
}

/** Puts the box beside the control, on the other side if there is no room, and always in the window. */
function place(box: HTMLElement, beside: Element, side: Side): void {
  const from = beside.getBoundingClientRect();
  const { x: zeroX, y: zeroY, width, height } = unmoved(box);
  const { clientWidth, clientHeight } = document.documentElement;
  const room = {
    top: from.top - height,
    bottom: clientHeight - from.bottom - height,
    left: from.left - width,
    right: clientWidth - from.right - width,
  };
  const to = room[side] < gap + edge && room[opposite[side]] > room[side] ? opposite[side] : side;
  const upright = to === 'top' || to === 'bottom';
  const x = upright
    ? from.left + (from.width - width) / 2
    : to === 'left'
      ? from.left - width - gap
      : from.right + gap;
  const y = upright
    ? to === 'top'
      ? from.top - height - gap
      : from.bottom + gap
    : from.top + (from.height - height) / 2;
  const inside = (value: number, size: number, all: number): number =>
    Math.max(edge, Math.min(value, all - size - edge));
  if (box.dataset['side'] !== to) box.dataset['side'] = to;
  moveTo(box, inside(x, width, clientWidth) - zeroX, inside(y, height, clientHeight) - zeroY);
}
