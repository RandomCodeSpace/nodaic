'use client';

import { ContextMenu as BaseContextMenu } from '@base-ui/react/context-menu';
import { DirectionProvider } from '@base-ui/react/direction-provider';
import { type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { useDirectionOf } from './direction.ts';
import { MenuPopup } from './menu-popup.tsx';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

/** The `ref` gives the area. The other props go to the list. */
export interface ContextMenuProps extends Omit<NativeProps<'div'>, 'children'> {
  /**
   * The area that opens the menu with a right click or a long press. Give it `tabIndex={0}`, so that
   * the menu key of a keyboard opens it too.
   */
  trigger: ReactElement;
  /** The items, the same as for `Menu`. */
  children: ReactNode;
  onOpenChange?: (open: boolean) => void;
}

// Base UI writes this as a style attribute. The class does the same without one.
const noStyle = { WebkitTouchCallout: undefined };

export const ContextMenu = withRef(function ContextMenu(
  { trigger, onOpenChange, ...rest }: ContextMenuProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const [direction, read] = useDirectionOf();
  const area = useJoinedRef(read, ref);
  return (
    <DirectionProvider direction={direction ?? 'ltr'}>
      <BaseContextMenu.Root onOpenChange={(next) => onOpenChange?.(next)}>
        <BaseContextMenu.Trigger ref={area} render={trigger} style={noStyle} className="nd-context-area" />
        <MenuPopup {...rest} direction={direction} />
      </BaseContextMenu.Root>
    </DirectionProvider>
  );
});
