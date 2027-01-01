// What a closed menu has: `menu-code.ts` loads the rest.

import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import type { Title } from './closed-types.ts';
import { menuCode } from './menu-code.ts';
import type { Wish } from './menu-place.ts';
import type { Change, Opening } from './menu-start.ts';
import { oneOf } from './one-of.ts';
import { ask, type Closing, type FinalFocus, type OpenDetails } from './popup.ts';
import { useLayoutEffect } from './use-layout-effect.ts';

/** The items. A function makes them only when the menu opens. */
export type MenuItems = ReactNode | (() => ReactNode);

/** A press of the user gives the menu its place. So the application can close it or keep it closed, but not open it. */
export type Closable =
  | { open?: never; onOpenChange?: (open: boolean, details: OpenDetails) => void }
  | { open: boolean | undefined; onOpenChange: (open: boolean, details: OpenDetails) => void };

/** The edge of the button that the menu opens at. */
export interface MenuPlace {
  /** Where the menu opens. It goes to the other side if there is no room. */
  side?: 'top' | 'bottom';
  /** The edge of the button that the menu starts at. */
  align?: 'start' | 'end';
}

/** What a menu is on a phone. */
export type MenuPhone<Heading extends ReactNode = ReactNode> =
  | { phone?: undefined; title?: undefined }
  | {
      /**
       * On a small screen with a finger, the menu is a sheet at the bottom, with a title and a close button. Use it for a menu
       * with many items or with groups.
       */
      phone: 'sheet';
      /** The name of the menu. Only the sheet shows it. */
      title: Title<Heading>;
    };

/** The place for a value that can be wrong. */
export function wishOf({ side = 'bottom', align = 'start' }: MenuPlace): Wish {
  return {
    side: oneOf(side, ['top', 'bottom'], 'bottom'),
    align: oneOf(align, ['start', 'end'], 'start'),
  };
}

interface MenuState extends Closing, FinalFocus {
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean, details: OpenDetails) => void) | undefined;
}

export interface Shown {
  /** Null while the menu is closed. */
  opening: Opening | null;
  latestRef: RefObject<Change>;
  /** The list had the focus when it went out of the page. */
  lostRef: RefObject<boolean>;
}

/** The menu opens at its button, because no press gave it a place. */
const byCode: Opening = { control: null, area: false, key: '', start: 'list', back: null };

/**
 * If a menu is open, and what happens when it closes. `add` tells the listeners of the page about it, and must always
 * be the same. `needsPress` is for a menu that has no place without a press.
 */
export function useMenuState({
  open,
  defaultOpen = false,
  onOpenChange,
  onClosed,
  finalFocus,
  add,
  needsPress = false,
}: MenuState & { add: (change: Change) => () => void; needsPress?: boolean }): Shown {
  const [own, setOwn] = useState<Opening | null>(defaultOpen ? byCode : null);
  const lostRef = useRef(false);
  const last = useRef<{ opening: Opening; around: Element | null }>(undefined);
  const latestRef = useRef<Change>(refuse);
  const opening = open === undefined ? own : open ? (own ?? (needsPress ? null : byCode)) : null;
  // After a close
  useEffect(() => {
    if (opening) {
      // The row of the button can go away while the menu is open. Then the list around it gets the focus.
      if (last.current?.opening !== opening)
        last.current = { opening, around: opening.control?.parentElement?.closest('[tabindex]') ?? null };
    } else if (last.current) {
      const { opening: old, around } = last.current;
      last.current = undefined;
      if (lostRef.current) menuCode.now()?.giveFocus(old.back ?? old.control, around, finalFocus);
      onClosed?.();
    }
  });
  // This is all that a closed menu does. A `useEffect` runs some time after the button is in the page, and a press before it
  // would do nothing.
  useLayoutEffect(() => {
    const change: Change = (next, reason) => {
      if (!ask(onOpenChange, next !== null, reason)) return false;
      if (next || open === undefined) setOwn(next);
      return true;
    };
    latestRef.current = change;
    return add(change);
  });
  return { opening, latestRef, lostRef };
}

const refuse: Change = () => false;
