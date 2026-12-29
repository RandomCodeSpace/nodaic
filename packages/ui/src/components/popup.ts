import type { RefObject } from 'react';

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

export interface Closing {
  /** Runs one time after each closing, when the part is out of view and the focus is back. */
  onClosed?: () => void;
}

export interface FinalFocus {
  /**
   * What gets the focus after the closing. Normally it is the element that had it before. `false` moves nothing.
   * @shown RefObject<HTMLElement> | false
   */
  finalFocus?: FocusTarget;
}

export interface InitialFocus {
  /**
   * What gets the focus after the opening. Normally it is the first control. `false` moves nothing.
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
}

interface Part extends Closing {
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: OpenChange | undefined;
}

/** The properties of a root of Base UI. `read` gets the trigger. */
export function rootOf(
  { open, defaultOpen, onOpenChange, onClosed }: Part,
  read?: (trigger: Element | undefined) => void,
): Pick<Part, 'open' | 'defaultOpen'> & {
  onOpenChange: (open: boolean, change: BaseChange) => void;
  onOpenChangeComplete: (open: boolean) => void;
} {
  return {
    open,
    defaultOpen,
    onOpenChange: (next, change) => {
      read?.(change.trigger);
      if (!ask(onOpenChange, next, reasons[change.reason] ?? 'other')) change.cancel();
    },
    onOpenChangeComplete: (next) => {
      if (!next) onClosed?.();
    },
  };
}

/** The normal focus if an application in JavaScript gives something else. */
export function focusOf(target: FocusTarget | undefined): FocusTarget | undefined {
  return target === false || (target instanceof Object && 'current' in target) ? target : undefined;
}
