'use client';

import {
  cloneElement,
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  version,
  type ForwardedRef,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import { useLayoutEffect } from './use-layout-effect.ts';
import { createPortal } from 'react-dom';
import type { Title } from './closed-types.ts';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import { usePortalContainer } from './theme.tsx';
import { TooltipTriggerContext } from './tooltip-context.ts';
import { addTip, tipAttribute, type Opener } from './tooltip-control.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';

const DelayContext = createContext(600);

export interface TooltipProviderProps {
  /** The time in milliseconds before a tooltip opens. The next one opens at once. */
  delay?: number;
  children: ReactNode;
}

/** Sets the delay for all tooltips in it. */
export function TooltipProvider({ delay = 600, children }: TooltipProviderProps): ReactElement {
  return <DelayContext.Provider value={delay}>{children}</DelayContext.Provider>;
}

type Side = 'top' | 'bottom' | 'left' | 'right';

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
  useEffect(() => {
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

type Values = Record<string, unknown>;

/** Joins what comes from outside with what the control has. Handlers run both, and the control wins for the rest. */
function Control({
  given,
  target,
  children,
}: {
  given: Values;
  target: ForwardedRef<HTMLButtonElement>;
  children: ReactElement;
}): ReactElement {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- an element can have each property
  const own = children.props as Values;
  // React 19 has the ref in the properties and warns about the old place.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- React has no type for the old place
  const ref = (Number.parseInt(version) >= 19 ? own['ref'] : (children as { ref?: unknown }).ref) as
    | Ref<HTMLButtonElement>
    | undefined;
  const joined = useJoinedRef<HTMLButtonElement>(asFunction(ref), target);
  const result: Values = { ...given, ...own };
  for (const [name, value] of Object.entries(given)) {
    const first = own[name];
    if (typeof first === 'function' && typeof value === 'function')
      result[name] = (...event: unknown[]): void => {
        first(...event);
        value(...event);
      };
  }
  const names = [given['className'], own['className']].filter((name) => typeof name === 'string');
  if (names.length > 0) result['className'] = names.join(' ');
  result['aria-describedby'] = given['aria-describedby'] ?? own['aria-describedby'];
  result['ref'] = joined;
  return cloneElement(children, result);
}

const none = { current: null };
function asFunction<Target>(ref: Ref<Target> | undefined) {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- both forms of a ref are correct here
  return (ref ?? none) as { current: Target | null };
}

const opposite = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as const;
const gap = 6;
const edge = 8;

interface PopupProps {
  id: string;
  side: Side;
  text: ReactNode;
  control: Element;
  by: Opener;
}

function Popup({ id, side, text, control, by }: PopupProps): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  const container = usePortalContainer() ?? document.body;
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    element.dir = getComputedStyle(control).direction;
    place(element, control, oneOf(side, ['top', 'bottom', 'left', 'right'], 'top'));
  });
  return createPortal(
    <div ref={box} className="nd-positioner nd-tooltip-place nd" data-by={by}>
      <div id={id} role="tooltip" className="nd-popup nd-tooltip nd">
        {text}
      </div>
    </div>,
    container,
  );
}

/** Puts the box beside the control, on the other side if there is no room, and always in the window. */
function place(box: HTMLElement, control: Element, side: Side): void {
  box.style.translate = 'none';
  const from = control.getBoundingClientRect();
  // A parent with a transform moves the zero of the box.
  const { x: zeroX, y: zeroY, width, height } = box.getBoundingClientRect();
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
  box.dataset['side'] = to;
  box.style.translate = `${String(Math.round(inside(x, width, clientWidth) - zeroX))}px ${String(Math.round(inside(y, height, clientHeight) - zeroY))}px`;
}
