'use client';

import { useId, useMemo, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { areaAttribute, buttonProps, type MenuButton } from './menu-attributes.ts';
import { useSayLost } from './menu-lost.ts';
import { addMenu } from './menu-start.ts';
import { MenuPopup } from './menu-popup.tsx';
import { useMenuState, wishOf, type Closable, type MenuPhone, type MenuPlace } from './menu-state.ts';
import type { NativeProps } from './native-props.ts';
import type { Closing, FinalFocus } from './popup.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { withRef } from './with-ref.ts';

/** What an area gets from its context menu. */
export interface MenuArea {
  'data-nd-area': string;
}

/** Joins many buttons and areas with one `SharedMenu`. */
export interface MenuLink<Key extends string = string> {
  /** The name of the menu in the page. */
  id: string;
  /** The properties for a button that opens the menu. The items get the key. */
  button: (key: Key) => MenuButton;
  /** The properties for an area that opens the menu with a right click, a long press or the menu key. */
  area: (key: Key) => MenuArea;
}

/**
 * Makes the link between a `SharedMenu` and its buttons. The key says which row it is, for example its `id`. It is a
 * text and not an object, so a button costs nothing, and the items always show the present data of the row.
 */
export function useMenu<Key extends string = string>(): MenuLink<Key> {
  const id = useId();
  return useMemo(
    () => ({
      id,
      button: (key) => buttonProps(`${id} ${key}`),
      area: (key) => ({ [areaAttribute]: `${id} ${key}` }),
    }),
    [id],
  );
}

interface SharedMenuBase<Key extends string>
  extends Omit<NativeProps<'div'>, 'children' | 'title'>, MenuPlace {
  /** The result of `useMenu`. */
  menu: MenuLink<Key>;
  /** Makes the items for the row with this key. Without items, for example for a row that is gone, the menu closes. */
  children: (key: Key) => ReactNode;
}

export type SharedMenuProps<
  Key extends string = string,
  Heading extends ReactNode = ReactNode,
> = SharedMenuBase<Key> & MenuPhone<Heading> & Closable & Closing & FinalFocus;

/** One menu for many buttons and areas, for example for the rows of a long list. */
export const SharedMenu = withRef(function SharedMenu<Key extends string, Heading extends ReactNode>(
  {
    menu: { id },
    children,
    open,
    onOpenChange,
    onClosed,
    finalFocus,
    side,
    align,
    ...rest
  }: SharedMenuProps<Key, Heading>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement | null {
  const state = { open, onOpenChange, onClosed, finalFocus };
  const sayLost = useSayLost();
  const shown = useMenuState({
    ...state,
    needsPress: true,
    add: (change) => addMenu(id, change, sayLost),
  });
  const { opening, latestRef } = shown;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only `button` and `area` give a key
  const items = opening && children(opening.key as Key);
  // The row can go away while its menu is open. A box without items would keep the focus.
  const isEmpty = opening !== null && !hasItems(items);
  useLayoutEffect(() => {
    if (isEmpty) latestRef.current(null, 'other');
  }, [isEmpty, latestRef]);
  if (!opening || isEmpty) return null;
  return (
    <MenuPopup
      {...rest}
      target={ref}
      shown={shown}
      opening={opening}
      wish={opening.area ? wishOf({}) : wishOf({ side, align })}
    >
      {items}
    </MenuPopup>
  );
});

const hasItems = (items: ReactNode): boolean =>
  items !== null && items !== undefined && items !== false && (!Array.isArray(items) || items.length > 0);
