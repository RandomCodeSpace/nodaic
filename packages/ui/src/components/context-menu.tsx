'use client';

import { cloneElement, useId, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { Control } from './control.tsx';
import { cx } from './cx.ts';
import { areaAttribute } from './menu-attributes.ts';
import { useSayLost } from './menu-lost.ts';
import { addMenu } from './menu-start.ts';
import { MenuPopup } from './menu-popup.tsx';
import { useMenuState, wishOf, type Closable, type MenuItems, type MenuPhone } from './menu-state.ts';
import type { NativeProps } from './native-props.ts';
import type { Closing, FinalFocus } from './popup.ts';
import { withRef } from './with-ref.ts';

interface ContextMenuBase extends Omit<NativeProps<'div'>, 'children' | 'title'> {
  /**
   * The area that opens the menu with a right click or a long press. Give it `tabIndex={0}`, so that
   * the menu key of a keyboard opens it too.
   */
  trigger: ReactElement;
  /** The items, the same as for `Menu`. A function makes them only when the menu opens. */
  children: MenuItems;
}

/** The `ref` gives the area. The other props go to the list. */
export type ContextMenuProps<Heading extends ReactNode = ReactNode> = ContextMenuBase &
  MenuPhone<Heading> &
  Closable &
  Closing &
  FinalFocus;

export const ContextMenu = withRef(function ContextMenu<Heading extends ReactNode>(
  { trigger, children, open, onOpenChange, onClosed, finalFocus, ...rest }: ContextMenuProps<Heading>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const id = useId();
  const state = { open, onOpenChange, onClosed, finalFocus };
  const sayLost = useSayLost();
  const shown = useMenuState({
    ...state,
    needsPress: true,
    add: (change) => addMenu(id, change, sayLost),
  });
  const given = { [areaAttribute]: id, className: 'nd-context-area' };
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- an element can have a class
  const area = trigger as ReactElement<{ className?: string }>;
  return (
    <>
      {ref ? (
        <Control given={given} target={ref}>
          {trigger}
        </Control>
      ) : (
        cloneElement(area, { ...given, className: cx(given.className, area.props.className) })
      )}
      {shown.opening && (
        <MenuPopup {...rest} target={null} shown={shown} opening={shown.opening} wish={wishOf({})}>
          {typeof children === 'function' ? children() : children}
        </MenuPopup>
      )}
    </>
  );
});
