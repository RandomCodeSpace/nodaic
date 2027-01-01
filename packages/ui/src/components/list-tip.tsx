'use client';

import { useContext, useState, type ReactElement, type ReactNode } from 'react';
import { addTip, type Opener, type TipPart } from './tooltip-control.ts';
import { DelayContext, Popup, type Side } from './tooltip-popup.tsx';
import { useLayoutEffect } from './use-layout-effect.ts';

interface ListTipProps {
  /** Each control of the list has it as its `tipAttribute`. */
  name: string;
  /** Opens only while a text in the control is cut. */
  onlyIfCut?: boolean;
  side: Side;
  /** The part of the control that the tooltip stands beside. Without it, this is the control. */
  anchorOf?: ((element: Element) => Element | null) | undefined;
  /** The part of the control that opens it for the pointer. Without it, this is the control. */
  partOf?: ((element: Element) => TipPart) | undefined;
  /** The name of the control says the same, so a screen reader gets nothing more. */
  textOf: (element: Element) => string;
  /** What is only in the tooltip. It then describes the control. It is asked only while the tooltip is open. */
  factsOf?: ((element: Element) => ReactNode) | undefined;
}

/** One tooltip for all controls of a list. */
export function ListTip({
  name,
  onlyIfCut = false,
  side,
  anchorOf,
  partOf,
  textOf,
  factsOf,
}: ListTipProps): ReactElement | null {
  const delay = useContext(DelayContext);
  const [open, setOpen] = useState<{ element: Element; by: Opener } | null>(null);
  useLayoutEffect(
    () =>
      addTip(name, {
        delay,
        press: false,
        cut: onlyIfCut,
        part: partOf,
        show: (element, by) => setOpen(element && { element, by }),
      }),
    [name, delay, onlyIfCut, partOf],
  );
  const element = open?.element.isConnected ? open.element : undefined;
  const facts = element && factsOf?.(element);
  const describes = facts !== undefined && facts !== null && facts !== false && facts !== '';
  const id = `${name}tip`;
  useLayoutEffect(() => {
    if (!element || !describes) return undefined;
    element.setAttribute('aria-describedby', id);
    return () => element.removeAttribute('aria-describedby');
  }, [element, describes, id]);
  if (!open || !element) return null;
  const text = describes ? facts : textOf(element);
  return text === '' ? null : (
    <Popup id={id} side={side} text={text} control={anchorOf?.(element) ?? element} by={open.by} />
  );
}
