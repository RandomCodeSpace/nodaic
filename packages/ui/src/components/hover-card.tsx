'use client';
import { PreviewCard } from '@base-ui/react/preview-card';
import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import type { OpenablePopup } from './closed-types.ts';
import { cx } from './cx.ts';
import { openAs, rootOf, type Closing } from './popup.ts';
import { usePortalContainer } from './theme.tsx';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface HoverCardBase extends NativeProps<'a'> {
  href: string;
  /** A visual preview. Include this information on the linked page too. */
  preview: ReactNode;
}

export type HoverCardProps = HoverCardBase & OpenablePopup & Closing;

export const HoverCard = withRef(function HoverCard(
  { preview, open, defaultOpen, onOpenChange, onClosed, className, ...rest }: HoverCardProps,
  ref: ForwardedRef<HTMLAnchorElement>,
): ReactElement {
  const container = usePortalContainer();
  return (
    <PreviewCard.Root {...rootOf({ open, defaultOpen, onOpenChange, onClosed })}>
      <PreviewCard.Trigger {...rest} ref={ref} className={cx('nd-hover-link', className)} />
      <PreviewCard.Portal container={container}>
        <PreviewCard.Positioner sideOffset={8} className="nd-hover-position nd">
          <PreviewCard.Popup render={openAs('hover-card')} className="nd-hover-card nd">
            {preview}
          </PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  );
});
