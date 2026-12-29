'use client';

import { ContextMenu as BaseContextMenu } from '@base-ui/react/context-menu';
import { DirectionProvider } from '@base-ui/react/direction-provider';
import { useState, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { useDirectionOf } from './direction.ts';
import { MenuPopup } from './menu-popup.tsx';
import { rootOf, type Closing, type FinalFocus, type OpenDetails } from './popup.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface ContextMenuBase extends Omit<NativeProps<'div'>, 'children'> {
  /**
   * The area that opens the menu with a right click or a long press. Give it `tabIndex={0}`, so that
   * the menu key of a keyboard opens it too.
   */
  trigger: ReactElement;
  /** The items, the same as for `Menu`. */
  children: ReactNode;
}

/** A press of the user gives the menu its place. So the application can close it or keep it closed, but not open it. */
type Closable =
  | { open?: never; onOpenChange?: (open: boolean, details: OpenDetails) => void }
  | { open: boolean | undefined; onOpenChange: (open: boolean, details: OpenDetails) => void };

/** The `ref` gives the area. The other props go to the list. */
export type ContextMenuProps = ContextMenuBase & Closable & Closing & FinalFocus;

// Base UI writes this as a style attribute. The class does the same without one.
const noStyle = { WebkitTouchCallout: undefined };

export const ContextMenu = withRef(function ContextMenu(
  { trigger, open, onOpenChange, onClosed, ...rest }: ContextMenuProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const [direction, read] = useDirectionOf();
  // Without a press, the menu has no place.
  const [pressed, setPressed] = useState(false);
  const area = useJoinedRef(read, ref);
  return (
    <DirectionProvider direction={direction ?? 'ltr'}>
      <BaseContextMenu.Root
        {...rootOf({ open: open && pressed, onOpenChange, onClosed }, () => setPressed(true))}
      >
        <BaseContextMenu.Trigger ref={area} render={trigger} style={noStyle} className="nd-context-area nd" />
        <MenuPopup {...rest} direction={direction} />
      </BaseContextMenu.Root>
    </DirectionProvider>
  );
});
