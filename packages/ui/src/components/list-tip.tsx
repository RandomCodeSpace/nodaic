'use client';

import { useContext, useState, type ReactElement } from 'react';
import { addTip, type Opener } from './tooltip-control.ts';
import { DelayContext, Popup, type Side } from './tooltip-popup.tsx';
import { useLayoutEffect } from './use-layout-effect.ts';

interface ListTipProps {
  /** Each control of the list has it as its `tipAttribute`. */
  name: string;
  /** Opens only while a text in the control is cut. */
  onlyIfCut?: boolean;
  side: Side;
  textOf: (element: Element) => string;
}

/** One tooltip for all controls of a list. Their names say the same, so a screen reader gets nothing more. */
export function ListTip({ name, onlyIfCut = false, side, textOf }: ListTipProps): ReactElement | null {
  const delay = useContext(DelayContext);
  const [open, setOpen] = useState<{ element: Element; by: Opener } | null>(null);
  useLayoutEffect(
    () =>
      addTip(name, {
        delay,
        press: false,
        cut: onlyIfCut,
        show: (element, by) => setOpen(element && { element, by }),
      }),
    [name, delay, onlyIfCut],
  );
  return open?.element.isConnected ? (
    <Popup id={`${name}tip`} side={side} text={textOf(open.element)} control={open.element} by={open.by} />
  ) : null;
}
