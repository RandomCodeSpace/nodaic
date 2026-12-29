'use client';
import { PreviewCard } from '@base-ui/react/preview-card';
import type { ForwardedRef, ReactElement, ReactNode } from 'react';
import { cx } from './cx.ts';
import { usePortalContainer } from './theme.tsx';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface HoverCardProps extends NativeProps<'a'> {
  href: string;
  /** A visual preview. Include this information on the linked page too. */
  preview: ReactNode;
}
export const HoverCard = withRef(function HoverCard(
  { preview, className, ...rest }: HoverCardProps,
  ref: ForwardedRef<HTMLAnchorElement>,
): ReactElement {
  const container = usePortalContainer();
  return (
    <PreviewCard.Root>
      <PreviewCard.Trigger {...rest} ref={ref} className={cx('nd-hover-link', className)} />
      <PreviewCard.Portal container={container}>
        <PreviewCard.Positioner sideOffset={8} className="nd-hover-position">
          <PreviewCard.Popup className="nd-hover-card">{preview}</PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  );
});
