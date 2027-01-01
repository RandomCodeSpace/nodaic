import {
  useCallback,
  useRef,
  useState,
  type ForwardedRef,
  type MouseEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Control } from './control.tsx';
import { PortalContext, portalAttribute } from './portal-context.ts';
import { usePortalPlace } from './theme.tsx';

/** The frame of a lifted row is not from React, so the place around it hears the presses: `lift.ts`. */
function isOutside({ target: pressed, currentTarget }: MouseEvent): boolean {
  return (
    pressed instanceof Element &&
    pressed.parentElement === currentTarget &&
    pressed.matches(`.nd-backdrop, .nd-lift`)
  );
}

/** The place of a window or a popover at the end of the page. What opens from it goes into the same place, above it. */
export function LayerPlace({
  children,
  onOutside,
}: {
  children: ReactNode;
  /** A press on the shade of a window, or on the row that is lifted above it. */
  onOutside?: () => void;
}): ReactElement | null {
  const target = usePortalPlace();
  const [place, setPlace] = useState<HTMLElement | null>(null);
  // A closed window that stays in the page keeps its place.
  const stand = useCallback((element: HTMLElement | null) => {
    if (element) setPlace(element);
  }, []);
  if (!target) return null;
  const presses = onOutside && {
    // The focus stays in the window, also at its place in a text.
    onMouseDown: (event: MouseEvent): void => {
      if (isOutside(event)) event.preventDefault();
    },
    onClick: (event: MouseEvent): void => {
      if (isOutside(event)) onOutside();
    },
  };
  return createPortal(
    <div ref={stand} className="nd-part nd" {...{ [portalAttribute]: '' }} {...presses}>
      <PortalContext.Provider value={place ?? false}>{children}</PortalContext.Provider>
    </div>,
    target,
  );
}

interface TriggerProps {
  /** The control of the application. */
  children: ReactElement;
  /** The id of the popup. */
  popup: string;
  shown: boolean;
  /** Gets true for a finger. */
  onPress: (byTouch: boolean) => void;
  target: ForwardedRef<HTMLElement>;
}

/** Gives a control of the application what it needs to open a window or a popover. */
export function Trigger({ children, popup, shown, onPress, target, ...rest }: TriggerProps): ReactElement {
  const touch = useRef(false);
  const given = {
    ...rest,
    ...(children.type === 'button' ? { type: 'button' } : undefined),
    'aria-haspopup': 'dialog',
    'aria-expanded': shown,
    'aria-controls': shown ? popup : undefined,
    'data-popup-open': shown ? '' : undefined,
    onPointerDown: ({ pointerType }: PointerEvent) => {
      touch.current = pointerType === 'touch';
    },
    onClick: () => {
      onPress(touch.current);
      touch.current = false;
    },
  };
  return (
    <Control given={given} target={target}>
      {children}
    </Control>
  );
}
