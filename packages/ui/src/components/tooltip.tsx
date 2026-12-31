'use client';

import {
  cloneElement,
  useContext,
  useId,
  useState,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { useLayoutEffect } from './use-layout-effect.ts';
import type { Title } from './closed-types.ts';
import { Control } from './control.tsx';
import type { NativeProps } from './native-props.ts';
import { TooltipTriggerContext } from './tooltip-context.ts';
import { addTip, tipAttribute, type Opener } from './tooltip-control.ts';
import { DelayContext, Popup, type Side } from './tooltip-popup.tsx';
import { withRef } from './with-ref.ts';

export interface TooltipProviderProps {
  /** The time in milliseconds before a tooltip opens. The next one opens at once. */
  delay?: number;
  children: ReactNode;
}

/** Sets the delay for all tooltips in it. */
export function TooltipProvider({ delay = 600, children }: TooltipProviderProps): ReactElement {
  return <DelayContext.Provider value={delay}>{children}</DelayContext.Provider>;
}

export interface TooltipProps<Hint extends ReactNode = ReactNode> extends Omit<
  NativeProps<'button'>,
  'children' | 'content' | 'disabled'
> {
  /**
   * A few words. A touch screen does not show them, so the control must be clear without them. With `null`, there is no
   * tooltip, and the control stays the same element.
   */
  text: Title<Hint>;
  /** Turns the tooltip off for a time, for example while the menu of the same button is open. */
  disabled?: boolean;
  /** Opens only while the text of the control is cut, for example for a long name. */
  onlyIfCut?: boolean;
  side?: Side;
  /** A press opens it too, also with a finger. Use it for a mark whose only task is to explain. */
  openOnPress?: boolean;
  /** One control. A `Button` that is off stays reachable, so that it can say why. */
  children: ReactElement;
}

export const Tooltip = withRef(function Tooltip<Hint extends ReactNode>(
  {
    text,
    side = 'top',
    openOnPress = false,
    onlyIfCut = false,
    disabled = false,
    children,
    ...rest
  }: TooltipProps<Hint>,
  ref: ForwardedRef<HTMLButtonElement>,
): ReactElement {
  const id = useId();
  const delay = useContext(DelayContext);
  const [open, setOpen] = useState<{ element: Element; by: Opener } | null>(null);
  const off = disabled || text === undefined || text === null || text === '' || text === false;
  // Before the first picture, so that the first press or hover counts
  useLayoutEffect(() => {
    if (off) return undefined;
    const remove = addTip(id, {
      delay,
      press: openOnPress,
      cut: onlyIfCut,
      show: (element, by) => setOpen(element && { element, by }),
    });
    return () => {
      remove();
      setOpen(null);
    };
  }, [id, delay, openOnPress, onlyIfCut, off]);
  // A screen reader says the name already.
  const describes =
    open !== null && !onlyIfCut && !(typeof text === 'string' && text.trim() === nameOf(open.element));
  const own = off
    ? {}
    : { [tipAttribute]: id, ...(describes ? { 'aria-describedby': `${id}tip` } : undefined) };
  // Something around the tooltip, such as the trigger of a menu, can give more to the control.
  let more = ref !== null;
  for (const _ in rest) more = true;
  return (
    <TooltipTriggerContext.Provider value={true}>
      {more ? (
        <Control given={{ ...rest, ...own }} target={ref}>
          {children}
        </Control>
      ) : (
        cloneElement(children, own)
      )}
      {open && !off && <Popup id={`${id}tip`} side={side} text={text} control={open.element} by={open.by} />}
    </TooltipTriggerContext.Provider>
  );
});

function nameOf(element: Element): string {
  return (element.getAttribute('aria-label') ?? element.textContent).trim();
}
