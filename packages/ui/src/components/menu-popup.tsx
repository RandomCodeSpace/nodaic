'use client';

import { Menu as BaseMenu } from '@base-ui/react/menu';
import type { ForwardedRef } from 'react';
import { cx } from './cx.ts';
import { focusOf, type FinalFocus } from './popup.ts';
import { usePortalContainer } from './theme.tsx';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface MenuPopupProps extends NativeProps<'div'>, FinalFocus {
  direction: 'ltr' | 'rtl' | undefined;
  align?: 'start' | 'end';
  alignOffset?: number;
  sideOffset?: number;
}

/** The list of a menu, of a context menu and of a submenu. */
export const MenuPopup = withRef(function MenuPopup(
  { direction, align, alignOffset, sideOffset, finalFocus, className, ...rest }: MenuPopupProps,
  ref: ForwardedRef<HTMLDivElement>,
) {
  return (
    <BaseMenu.Portal container={usePortalContainer()}>
      <BaseMenu.Positioner
        className="nd-positioner nd"
        positionMethod="fixed"
        dir={direction}
        collisionPadding={8}
        {...(align === undefined ? {} : { align })}
        {...(alignOffset === undefined ? {} : { alignOffset })}
        {...(sideOffset === undefined ? {} : { sideOffset })}
      >
        <BaseMenu.Popup
          {...rest}
          ref={ref}
          finalFocus={focusOf(finalFocus)}
          className={cx('nd-popup nd-menu', className)}
        />
      </BaseMenu.Positioner>
    </BaseMenu.Portal>
  );
});
