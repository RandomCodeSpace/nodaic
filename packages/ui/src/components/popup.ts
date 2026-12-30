'use client';

import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactElement,
  type RefObject,
} from 'react';
import { useNativePopups } from './native-popup.ts';
import { hasField, stayInside } from './tab-stops.ts';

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
   * that the arrow keys scroll it, and the first control of a popover. `false` moves nothing.
   * @shown RefObject<HTMLElement> | false
   */
  initialFocus?: FocusTarget;
}

type OpenChange = (open: boolean, details: OpenDetails) => void;

const reasons: Partial<Record<string, OpenReason>> = {
  'trigger-press': 'press',
  'input-press': 'press',
  'list-navigation': 'press',
  'trigger-hover': 'hover',
  'trigger-focus': 'focus',
  'focus-out': 'focus',
  'input-change': 'type',
  'input-clear': 'type',
  'item-press': 'item',
  'outside-press': 'outside',
  // The user held the button of the mouse and let it go outside.
  'cancel-open': 'outside',
  'escape-key': 'escape',
  'close-press': 'close-button',
};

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

/** A change as Base UI tells it. */
export interface BaseChange {
  reason: string;
  cancel: () => void;
  trigger: Element | undefined;
  event: Event;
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
  /** The properties of a root of Base UI. */
  root: {
    open: boolean;
    onOpenChange: (open: boolean, change: BaseChange) => void;
    onOpenChangeComplete: (open: boolean) => void;
  };
  shown: boolean;
  /** The pointer or the focus opened it, and nothing else happened. So it closes in the same way. */
  light: boolean;
  /** The user pressed something, so the pointer does not close it any more. */
  keep: () => void;
  /** Opens or closes it from inside. The result is false if the application refuses it. */
  change: (open: boolean, reason: OpenReason) => boolean;
}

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
 * The state of a part that opens above the page. `read` gets the trigger. `stays` can keep it open without a question to
 * the application.
 */
export function usePopup(
  { open, defaultOpen = false, onOpenChange, onClosed, closeOnBack = true }: Part,
  read?: (trigger: Element | undefined) => void,
  stays?: (change: BaseChange) => boolean,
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
  useBack(closeOnBack && shown && !light, () => void change(false, 'back'));
  return {
    shown,
    light,
    keep: () => {
      if (light) setOwn({ open: true, light: false });
    },
    change,
    root: {
      open: shown,
      onOpenChange: (next, base) => {
        read?.(base.trigger);
        const refused = !next && stays?.(base) === true;
        if (refused || !change(next, reasons[base.reason] ?? 'other')) base.cancel();
        // With the focus outside of the popup, the key comes from the page.
        if (base.reason === 'escape-key') base.event.stopImmediatePropagation();
      },
      onOpenChangeComplete: (next) => {
        if (!next) onClosed?.();
      },
    },
  };
}

function useRoot(part: Part, read?: (trigger: Element | undefined) => void): Popup['root'] {
  return usePopup(part, read).root;
}
/** For a part that needs only the properties of the root. */
export { useRoot as rootOf };

/** What is open. The name is public: an application reads it in `data-nd-popup`. */
export type PopupKind =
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

/** The `render` of a popup of Base UI. The element has the attribute only while it is open, and not while it closes. */
export function openAs(
  kind: PopupKind,
): (props: HTMLAttributes<HTMLElement>, state: { open: boolean }) => ReactElement {
  return (props, { open }) => createElement('div', { ...props, 'data-nd-popup': open ? kind : undefined });
}

type KeyHandler = ((event: KeyboardEvent<HTMLDivElement>) => void) | undefined;

/** Keeps the keys of a popup away from the page around it. A combination, such as Ctrl K, can be for the page. */
export function ownKeys(more?: KeyHandler): (event: KeyboardEvent<HTMLDivElement>) => void {
  return (event) => {
    more?.(event);
    const { currentTarget: popup, target } = event;
    // A window keeps the focus itself. A popover does it only if a person can lose something in it.
    if (
      event.key === 'Tab' &&
      !event.defaultPrevented &&
      popup.getAttribute('data-nd-popup') === 'popover' &&
      target instanceof Node &&
      popup.contains(target) &&
      hasField(popup) &&
      stayInside(popup, event.shiftKey)
    )
      event.preventDefault();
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
