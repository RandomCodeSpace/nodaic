'use client';

import { type ForwardedRef } from 'react';
import { Popover as BasePopover } from '@base-ui/react/popover';
import type { ReactElement, ReactNode } from 'react';
import type { Openable, Title } from './closed-types.ts';
import { cx } from './cx.ts';
import { useDirectionOf } from './direction.ts';
import { oneOf } from './one-of.ts';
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

export type PopoverProps<Heading extends ReactNode = ReactNode> = PopoverBase<Heading> & Openable;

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
    className,
    children,
    ...rest
  }: PopoverProps<Heading>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const [direction, read] = useDirectionOf();
  return (
    <BasePopover.Root
      {...(open === undefined ? {} : { open })}
      {...(defaultOpen === undefined ? {} : { defaultOpen })}
      onOpenChange={(next, details) => {
        read(details.trigger);
        onOpenChange?.(next);
      }}
    >
      <BasePopover.Trigger ref={read} render={trigger} />
      <BasePopover.Portal container={usePortalContainer()}>
        <BasePopover.Positioner
          className="nd-positioner"
          positionMethod="fixed"
          dir={direction}
          side={oneOf(side, ['top', 'bottom'], 'bottom')}
          align={oneOf(align, ['start', 'center', 'end'], 'start')}
          sideOffset={6}
          collisionPadding={8}
        >
          <BasePopover.Popup {...rest} ref={ref} className={cx('nd-popup nd-popover', className)}>
            <BasePopover.Title className={hideTitle ? 'nd-hidden' : 'nd-popover-title'}>
              {title}
            </BasePopover.Title>
            {children}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
});
