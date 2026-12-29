'use client';

import { useRef, type ForwardedRef } from 'react';
import { Popover as BasePopover } from '@base-ui/react/popover';
import type { ReactElement, ReactNode } from 'react';
import type { OpenablePopup, Title } from './closed-types.ts';
import { cx } from './cx.ts';
import { useDirectionOf } from './direction.ts';
import { oneOf } from './one-of.ts';
import {
  focusOf,
  rootOf,
  type Closing,
  type FinalFocus,
  type InitialFocus,
  type OpenDetails,
} from './popup.ts';
import { usePortalContainer } from './theme.tsx';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface PopoverBase<Heading extends ReactNode = ReactNode> extends Omit<NativeProps<'div'>, 'title'> {
  /** The button that opens it. */
  trigger: ReactElement;
  /** The name of the popover, at its top. */
  title: Title<Heading>;
  /** Keeps the title for a screen reader only. */
  hideTitle?: boolean;
  side?: 'top' | 'bottom';
  align?: 'start' | 'center' | 'end';
}

export type PopoverProps<Heading extends ReactNode = ReactNode> = PopoverBase<Heading> &
  OpenablePopup &
  Closing &
  InitialFocus &
  FinalFocus;

/** A small panel beside a button, for details or a few controls. The page stays in use. */
export const Popover = withRef(function Popover<Heading extends ReactNode>(
  {
    trigger,
    title,
    hideTitle = false,
    side = 'bottom',
    align = 'start',
    open,
    defaultOpen,
    onOpenChange,
    onClosed,
    initialFocus,
    finalFocus,
    className,
    children,
    ...rest
  }: PopoverProps<Heading>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const [direction, read] = useDirectionOf();
  const left = useRef(false);
  const change = (next: boolean, details: OpenDetails): void => {
    left.current = details.reason === 'outside' || details.reason === 'focus';
    onOpenChange?.(next, details);
  };
  const final = focusOf(finalFocus);
  return (
    <BasePopover.Root {...rootOf({ open, defaultOpen, onOpenChange: change, onClosed }, read)}>
      <BasePopover.Trigger ref={read} render={trigger} />
      <BasePopover.Portal container={usePortalContainer()}>
        <BasePopover.Positioner
          className="nd-positioner nd"
          positionMethod="fixed"
          dir={direction}
          side={oneOf(side, ['top', 'bottom'], 'bottom')}
          align={oneOf(align, ['start', 'center', 'end'], 'start')}
          sideOffset={6}
          collisionPadding={8}
        >
          <BasePopover.Popup
            {...rest}
            ref={ref}
            initialFocus={focusOf(initialFocus)}
            // The page stays in use. If the user went to a different control, the focus stays there.
            finalFocus={final ? () => (left.current && isOutside() ? false : final.current) : final}
            className={cx('nd-popup nd-popover', className)}
          >
            <BasePopover.Title className={hideTitle ? 'nd-hidden nd' : 'nd-popover-title nd'}>
              {title}
            </BasePopover.Title>
            {children}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
});

/** The focus is on something of the page, and not in a popup. */
function isOutside(): boolean {
  const { activeElement, body } = document;
  return activeElement !== null && activeElement !== body && !activeElement.closest('.nd-popup');
}
