'use client';

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { useNativePopups } from './native-popup.ts';

/** Why a part opens or closes. */
export type OpenReason =
  | 'press'
  | 'hover'
  | 'focus'
  | 'type'
  | 'item'
  | 'outside'
  | 'escape'
  | 'close-button'
  | 'back'
  | 'pull'
  | 'extra-action'
  | 'done'
  | 'hidden'
  | 'other';

/** What `onOpenChange` gets as its second argument. */
export interface OpenDetails {
  /** Why the part opens or closes. */
  reason: OpenReason;
  /** Refuses the change, so that the part stays as it is. Call it before the function ends. */
  cancel: () => void;
}

/** An element that gets the focus, or `false` to leave the focus where it is. */
export type FocusTarget = RefObject<HTMLElement | null> | false;

/** The same, or a function that gives the element. It runs after the closing, and `null` is the normal place. */
export type FinalFocusTarget = FocusTarget | (() => HTMLElement | null);

export interface Closing {
  /** Runs one time after each closing, when the part is out of view and the focus is back. */
  onClosed?: () => void;
}

export interface FinalFocus {
  /**
   * What gets the focus after the closing. Normally it is the element that had it before. A function can find an element
   * that is new in the page. `false` moves nothing.
   * @shown RefObject<HTMLElement> | (() => HTMLElement | null) | false
   */
  finalFocus?: FinalFocusTarget;
}

export interface InitialFocus {
  /**
   * What gets the focus after the opening. Normally it is the first field. Without a field, it is the text of a window, so
   * that the arrow keys scroll it, and the first control of a popover. With `false`, a popover moves nothing, and a window has
   * the focus itself, because the page waits.
   * @shown RefObject<HTMLElement> | false
   */
  initialFocus?: FocusTarget;
}

type OpenChange = (open: boolean, details: OpenDetails) => void;

/** Tells the application about a change. The result is false if the application refuses it. */
export function ask(change: OpenChange | undefined, open: boolean, reason: OpenReason): boolean {
  let agreed = true;
  change?.(open, {
    reason,
    cancel: () => {
      agreed = false;
    },
  });
  return agreed;
}

export interface Part extends Closing {
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: OpenChange | undefined;
  closeOnBack?: boolean | undefined;
}

/** For a window that has an address of its own. */
export interface BackClosing {
  /**
   * In a `BackProvider`, Back closes the window. With `false`, it takes no part in this, because the router of the
   * application closes it. A menu in it still does.
   */
  closeOnBack?: boolean;
}

export interface Popup {
  shown: boolean;
  /** The pointer or the focus opened it, and nothing else happened. So it closes in the same way. */
  light: boolean;
  /** The user pressed something, so the pointer does not close it any more. */
  keep: () => void;
  /** Opens or closes it from inside. The result is false if the application refuses it. */
  change: (open: boolean, reason: OpenReason) => boolean;
  /** Closes it for a person who leaves it. A part can ask before that. */
  leave: Leave;
}

/** The result is false if the application refuses it. */
export type Leave = (reason: OpenReason) => boolean;

/**
 * Tells `BackProvider` about an open popup, and gives the function that ends this. On a computer with a mouse, Back closes
 * no popup, but with `everywhere` it closes this part.
 */
export type Hold = (close: () => void, everywhere?: boolean) => () => void;

export const BackContext = createContext<Hold | null>(null);

/** While the popup is open, Back calls `close`. Without a `BackProvider`, it does nothing. */
export function useBack(open: boolean, close: () => void): void {
  const hold = useContext(BackContext);
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });
  useEffect(() => (open ? hold?.(() => latest.current()) : undefined), [hold, open]);
}

/**
 * The state of a part that opens above the page. `keeps` can keep it open without a question to the application, if a person
 * leaves it.
 */
export function usePopup(
  { open, defaultOpen = false, onOpenChange, closeOnBack = true }: Omit<Part, 'onClosed'>,
  keeps?: (reason: OpenReason) => boolean,
): Popup {
  useNativePopups();
  // What opened with the pointer or the focus alone closes in the same way, so it takes no part in Back.
  const [own, setOwn] = useState({ open: defaultOpen, light: false });
  const shown = open ?? own.open;
  const light = shown && own.light;
  // The next opening can come from the application.
  if (!shown && own.light) setOwn({ ...own, light: false });
  const change = (next: boolean, reason: OpenReason): boolean => {
    const agreed = ask(onOpenChange, next, reason);
    if (agreed) setOwn({ open: next, light: next && (reason === 'hover' || reason === 'focus') });
    return agreed;
  };
  const leave: Leave = (reason) => keeps?.(reason) === true || change(false, reason);
  useBack(closeOnBack && shown && !light, () => void leave('back'));
  return {
    shown,
    light,
    keep: () => {
      if (light) setOwn({ open: true, light: false });
    },
    change,
    leave,
  };
}

/** Runs `onClosed` after each closing, when the part is out of the page and the focus is back. */
export function useClosed(shown: boolean, onClosed: (() => void) | undefined): void {
  const latest = useRef(onClosed);
  const was = useRef(false);
  useEffect(() => {
    latest.current = onClosed;
  });
  useEffect(() => {
    // The focus goes back in a step of its own: `use-layer.ts`.
    if (was.current && !shown) queueMicrotask(() => latest.current?.());
    was.current = shown;
  }, [shown]);
}

/** What is open. The name is public: an application reads it in `data-nd-popup`. */
export type PopupKind =
  | 'choice-menu'
  | 'choices'
  | 'combobox'
  | 'confirm'
  | 'dialog'
  | 'drawer'
  | 'hover-card'
  | 'lightbox'
  | 'menu'
  | 'popover'
  | 'reader'
  | 'search'
  | 'tour';

type KeyHandler = ((event: KeyboardEvent<HTMLDivElement>) => void) | undefined;

/** Keeps the keys of a popup away from the page around it. A combination, such as Ctrl K, can be for the page. */
export function ownKeys(more?: KeyHandler): (event: KeyboardEvent<HTMLDivElement>) => void {
  return (event) => {
    more?.(event);
    if (!event.ctrlKey && !event.metaKey && !event.altKey) event.stopPropagation();
  };
}

/** The normal focus if an application in JavaScript gives something else. */
export function focusOf(target: FocusTarget | undefined): FocusTarget | undefined {
  return target === false || (target instanceof Object && 'current' in target) ? target : undefined;
}

/** The same for the focus after the closing. The function gives null for the normal place. */
export function finalOf(target: FinalFocusTarget | undefined): FinalFocusTarget | undefined {
  if (typeof target !== 'function') return focusOf(target);
  return () => {
    const element: unknown = target();
    return element instanceof HTMLElement ? element : null;
  };
}
